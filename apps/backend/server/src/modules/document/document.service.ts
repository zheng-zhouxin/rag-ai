import 'multer'

import { randomUUID } from 'node:crypto'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { BadRequestException, ConflictException, Inject, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { InjectRepository } from '@nestjs/typeorm'
import { AiEngineError, DocumentProcessor, EmbeddingEngine } from '@zzx-rag-ai/ai-engine'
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

const normalizeUploadedFileName = (fileName: string) => {
    if ([...fileName].some(character => character.charCodeAt(0) > 255)) {
        return fileName
    }

    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(fileName, character => character.charCodeAt(0)))
    } catch {
        return fileName
    }
}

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
        private readonly config: ConfigService,
        @Inject(DocumentProcessor)
        private readonly processor: DocumentProcessor,
        @Inject(EmbeddingEngine)
        private readonly embeddingEngine: EmbeddingEngine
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

        const fileName = normalizeUploadedFileName(file.originalname)
        const extension = path.extname(fileName).toLowerCase()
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
                    name: fileName,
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

    async processDocument(user: AuthUser, knowledgeBaseId: number, documentId: number): Promise<DocumentResponse> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const document = await this.documentRepository.findOneBy({ id: documentId, knowledgeBaseId })
        if (!document) {
            throw new NotFoundException('文档不存在')
        }
        if (document.status === 'processing') {
            throw new ConflictException('文档正在处理中')
        }
        if (document.status === 'chunked' || document.status === 'completed') {
            throw new ConflictException('文档已完成切分')
        }

        document.status = 'processing'
        document.errorMessage = null
        await this.documentRepository.save(document)

        try {
            const drafts = await this.processor.createChunks(document.storagePath, document.name, document.mimeType, {
                strategy: document.strategy,
                chunkSize: document.chunkSize,
                chunkOverlap: document.chunkOverlap,
            })
            const chunks = drafts.map((draft, chunkNo) =>
                this.chunkRepository.create({
                    knowledgeBaseId,
                    documentId: document.id,
                    chunkNo,
                    sourceName: document.name,
                    content: draft.content,
                    charCount: draft.content.length,
                    embedding: null,
                    metadata: draft.metadata,
                })
            )

            await this.chunkRepository.delete({ documentId: document.id })
            await this.chunkRepository.save(chunks)
            document.status = 'chunked'
            document.chunkCount = chunks.length
            document.errorMessage = null
            const chunkedDocument = await this.documentRepository.save(document)
            await this.refreshKnowledgeBaseStats(knowledgeBaseId)
            return { data: this.toDocumentItem(chunkedDocument), success: true }
        } catch (error) {
            await this.chunkRepository.delete({ documentId: document.id })
            document.status = 'failed'
            document.chunkCount = 0
            document.errorMessage = error instanceof Error ? error.message : '文档切分失败'
            await this.documentRepository.save(document)
            await this.refreshKnowledgeBaseStats(knowledgeBaseId)
            if (error instanceof AiEngineError) {
                throw new BadRequestException(error.message)
            }
            throw new InternalServerErrorException('文档切分失败')
        }
    }

    async vectorizeDocument(user: AuthUser, knowledgeBaseId: number, documentId: number): Promise<DocumentResponse> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const document = await this.documentRepository.findOneBy({ id: documentId, knowledgeBaseId })
        if (!document) {
            throw new NotFoundException('文档不存在')
        }
        if (document.status === 'completed') {
            throw new ConflictException('文档已完成向量化')
        }
        if (document.status === 'processing' || document.status === 'embedding') {
            throw new ConflictException('文档正在处理中')
        }
        if (document.status !== 'chunked') {
            throw new ConflictException('请先完成文档切分')
        }

        const chunks = await this.chunkRepository.find({
            where: { documentId: document.id, knowledgeBaseId },
            order: { chunkNo: 'ASC', id: 'ASC' },
        })
        if (chunks.length === 0) {
            throw new BadRequestException('文档没有可向量化的切片')
        }

        document.status = 'embedding'
        document.errorMessage = null
        await this.documentRepository.save(document)

        try {
            const hasImageChunk = chunks.some(chunk => chunk.metadata.contentType === 'image')
            const image = hasImageChunk ? await readFile(document.storagePath) : undefined
            const drafts = chunks.map(chunk => ({
                content: chunk.content,
                ...(chunk.metadata.contentType === 'image' && image ? { image, mimeType: document.mimeType } : {}),
                metadata: chunk.metadata,
            }))
            const embeddings = await this.embeddingEngine.embedChunks(drafts)
            const dimensions = embeddings[0]?.length ?? 0
            if (dimensions === 0 || embeddings.some(embedding => embedding.length !== dimensions)) {
                throw new AiEngineError('文档向量化服务返回的向量维度不一致')
            }

            chunks.forEach((chunk, index) => {
                chunk.embedding = embeddings[index] ?? null
            })
            document.status = 'completed'
            document.errorMessage = null

            const completedDocument = await this.documentRepository.manager.transaction(async manager => {
                await manager.save(ChunkEntity, chunks)
                return manager.save(DocumentEntity, document)
            })
            return { data: this.toDocumentItem(completedDocument), success: true }
        } catch (error) {
            document.status = 'chunked'
            document.errorMessage = error instanceof Error ? error.message : '文档向量化失败'
            await this.documentRepository.save(document)
            if (error instanceof AiEngineError) {
                throw new BadRequestException(error.message)
            }
            throw new InternalServerErrorException('文档向量化失败')
        }
    }

    async deleteDocument(user: AuthUser, knowledgeBaseId: number, documentId: number): Promise<{ id: number }> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const document = await this.documentRepository.findOneBy({ id: documentId, knowledgeBaseId })
        if (!document) {
            throw new NotFoundException('文档不存在')
        }

        const result = await this.documentRepository.delete({ id: documentId, knowledgeBaseId })
        if (!result.affected) {
            throw new NotFoundException('文档不存在')
        }

        await unlink(document.storagePath).catch(() => undefined)
        await this.refreshKnowledgeBaseStats(knowledgeBaseId)
        return { id: documentId }
    }

    async deleteChunk(user: AuthUser, knowledgeBaseId: number, chunkId: number): Promise<{ id: number }> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const chunk = await this.chunkRepository.findOneBy({ id: chunkId, knowledgeBaseId })
        if (!chunk) {
            throw new NotFoundException('切片不存在')
        }

        const result = await this.chunkRepository.delete({ id: chunkId, knowledgeBaseId })
        if (!result.affected) {
            throw new NotFoundException('切片不存在')
        }

        const chunkCount = await this.chunkRepository.count({ where: { documentId: chunk.documentId } })
        await this.documentRepository.update(chunk.documentId, { chunkCount })
        await this.refreshKnowledgeBaseStats(knowledgeBaseId)
        return { id: chunkId }
    }

    async updateChunkEnabled(user: AuthUser, knowledgeBaseId: number, chunkId: number, enabled: boolean): Promise<ChunkItem> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const chunk = await this.chunkRepository.findOneBy({ id: chunkId, knowledgeBaseId })
        if (!chunk) {
            throw new NotFoundException('切片不存在')
        }

        chunk.metadata = { ...chunk.metadata, enabled }
        return this.toChunkItem(await this.chunkRepository.save(chunk))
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
            name: normalizeUploadedFileName(document.name),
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
            sourceName: normalizeUploadedFileName(chunk.sourceName),
            content: chunk.content,
            charCount: chunk.charCount,
            embedded: Boolean(chunk.embedding?.length),
            enabled: chunk.metadata.enabled !== false,
            metadata: chunk.metadata,
            createdAt: chunk.createdAt.toISOString(),
            updatedAt: chunk.updatedAt.toISOString(),
        }
    }
}
