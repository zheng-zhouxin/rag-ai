import 'multer'

import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { InjectRepository } from '@nestjs/typeorm'
import type { AuthUser, ChunkItem, ChunkListResponse, DocumentItem, DocumentListResponse, DocumentResponse } from '@zzx-rag-ai/contracts'
import { Repository } from 'typeorm'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { DocumentEntity } from '../../entities/document.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { KnowledgeBaseService } from '../knowledge-base/knowledge-base.service.js'
import type { UploadDocumentDto } from './dto/upload-document.dto.js'

const supportedExtensions = new Set([
    '.csv',
    '.docx',
    '.jpeg',
    '.jpg',
    '.markdown',
    '.md',
    '.pdf',
    '.png',
    '.txt',
    '.webp',
    '.xls',
    '.xlsx',
])

@Injectable()
export class DocumentService {
    constructor(
        @InjectRepository(DocumentEntity)
        private readonly documentRepository: Repository<DocumentEntity>,
        @InjectRepository(ChunkEntity)
        private readonly chunkRepository: Repository<ChunkEntity>,
        @InjectRepository(KnowledgeBaseEntity)
        private readonly knowledgeBaseRepository: Repository<KnowledgeBaseEntity>,
        @Inject(KnowledgeBaseService)
        private readonly knowledgeBaseService: KnowledgeBaseService,
        @Inject(ConfigService)
        private readonly config: ConfigService
    ) {}

    async listDocuments(user: AuthUser, knowledgeBaseId: number): Promise<DocumentListResponse> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const documents = await this.documentRepository.find({
            where: { knowledgeBaseId },
            order: { updatedAt: 'DESC' },
        })
        return { data: documents.map(document => this.toDocumentItem(document)), success: true }
    }

    async listChunks(user: AuthUser, knowledgeBaseId: number): Promise<ChunkListResponse> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const chunks = await this.chunkRepository.find({
            where: { knowledgeBaseId },
            order: { chunkNo: 'ASC', id: 'ASC' },
        })
        return { data: chunks.map(chunk => this.toChunkItem(chunk)), success: true }
    }

    async uploadDocument(
        user: AuthUser,
        knowledgeBaseId: number,
        file: Express.Multer.File | undefined,
        options: UploadDocumentDto
    ): Promise<DocumentResponse> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        if (!file) {
            throw new BadRequestException('请选择需要上传的文档')
        }

        const extension = path.extname(file.originalname).toLowerCase()
        if (!supportedExtensions.has(extension)) {
            throw new BadRequestException('暂不支持该文件格式，请上传 PDF、图片、Excel、Word 或 Markdown 文件')
        }
        if (options.chunkOverlap >= options.chunkSize) {
            throw new BadRequestException('重叠长度必须小于切片长度')
        }

        const storageRoot = path.resolve(this.config.get<string>('DOCUMENT_STORAGE_PATH', '.data/uploads'))
        await mkdir(storageRoot, { recursive: true })
        const storagePath = path.join(storageRoot, `${randomUUID()}${extension}`)
        await writeFile(storagePath, file.buffer, { flag: 'wx' })

        let document: DocumentEntity
        try {
            document = await this.documentRepository.save(
                this.documentRepository.create({
                    knowledgeBaseId,
                    name: file.originalname,
                    storagePath,
                    mimeType: file.mimetype,
                    fileSize: file.size,
                    status: 'pending',
                    strategy: options.strategy,
                    chunkSize: options.chunkSize,
                    chunkOverlap: options.chunkOverlap,
                    chunkCount: 0,
                    importType: '本地上传',
                    errorMessage: null,
                })
            )
        } catch (error) {
            await unlink(storagePath).catch(() => undefined)
            throw error
        }
        await this.refreshKnowledgeBaseStats(knowledgeBaseId)
        return { data: this.toDocumentItem(document), success: true }
    }

    private async refreshKnowledgeBaseStats(knowledgeBaseId: number) {
        const [documentCount, chunkCount] = await Promise.all([
            this.documentRepository.count({ where: { knowledgeBaseId } }),
            this.chunkRepository.count({ where: { knowledgeBaseId } }),
        ])
        await this.knowledgeBaseRepository.update(knowledgeBaseId, { documentCount, chunkCount })
    }

    private toDocumentItem(document: DocumentEntity): DocumentItem {
        return {
            id: document.id,
            knowledgeBaseId: document.knowledgeBaseId,
            name: document.name,
            status: document.status,
            strategy: document.strategy,
            chunkSize: document.chunkSize,
            chunkOverlap: document.chunkOverlap,
            chunkCount: document.chunkCount,
            importType: document.importType,
            mimeType: document.mimeType,
            fileSize: document.fileSize,
            errorMessage: document.errorMessage,
            createdAt: document.createdAt.toISOString(),
            updatedAt: document.updatedAt.toISOString(),
        }
    }

    private toChunkItem(chunk: ChunkEntity): ChunkItem {
        return {
            id: chunk.id,
            knowledgeBaseId: chunk.knowledgeBaseId,
            documentId: chunk.documentId,
            chunkNo: chunk.chunkNo,
            sourceName: chunk.sourceName,
            content: chunk.content,
            charCount: chunk.charCount,
            embedded: Boolean(chunk.embedding?.length),
            metadata: chunk.metadata,
            createdAt: chunk.createdAt.toISOString(),
            updatedAt: chunk.updatedAt.toISOString(),
        }
    }
}
