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

// 允许上传的扩展名白名单，与 DocumentProcessor 支持的加载器保持一致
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

/**
 * 修正上传文件名的编码：部分浏览器把 UTF-8 文件名按 latin1 传上来，中文会变成乱码。
 * 已含非 ASCII 字符或解码失败时原样返回，避免把正常文件名改坏。
 */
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

/**
 * 文档服务：负责文件落盘、切分、向量化与切片管理。
 * 所有入口都先校验知识库归属，再操作数据。
 */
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

    /** 列出知识库下的文档，按最近更新倒序 */
    async listDocuments(user: AuthUser, knowledgeBaseId: number): Promise<DocumentListResponse> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId) // 归属校验，不存在或越权会直接 404
        const documents = await this.documentRepository.find({
            where: { knowledgeBaseId },
            order: { updatedAt: 'DESC' },
        })
        return { data: documents.map(document => this.toDocumentItem(document)), success: true }
    }

    /** 列出知识库下的全部切片，按文档内序号排列，便于对照原文顺序 */
    async listChunks(user: AuthUser, knowledgeBaseId: number): Promise<ChunkListResponse> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const chunks = await this.chunkRepository.find({
            where: { knowledgeBaseId },
            order: { chunkNo: 'ASC', id: 'ASC' },
        })
        return { data: chunks.map(chunk => this.toChunkItem(chunk)), success: true }
    }

    /**
     * 上传文档：校验格式与切片参数 → 文件落盘 → 写文档记录（状态 pending）。
     * 这一阶段不做解析，真正切分由 processDocument 触发。
     */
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
            throw new BadRequestException('重叠长度必须小于切片长度') // 提前拦截，避免切分器死循环或产出异常切片
        }

        // 存储目录可通过环境变量指定，默认落在项目下的 .data/uploads
        const storageRoot = path.resolve(this.config.get<string>('DOCUMENT_STORAGE_PATH', '.data/uploads'))
        await mkdir(storageRoot, { recursive: true })
        // 用 UUID 作为文件名，规避重名覆盖与原始文件名带来的路径风险
        const storagePath = path.join(storageRoot, `${randomUUID()}${extension}`)
        await writeFile(storagePath, file.buffer, { flag: 'wx' }) // wx：已存在即失败，绝不覆盖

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
            // 记录写失败时清掉刚落盘的文件，避免产生孤儿文件
            await unlink(storagePath).catch(() => undefined)
            throw error
        }
        await this.refreshKnowledgeBaseStats(knowledgeBaseId)
        return { data: this.toDocumentItem(document), success: true }
    }

    /**
     * 切分文档：调用处理器生成切片并整体替换旧切片（不做向量化）。
     * 状态流转 pending/failed → processing → chunked，异常时置为 failed 并记录原因。
     */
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

        // 先占位成 processing，防止重复点击造成并发切分
        document.status = 'processing'
        document.errorMessage = null
        await this.documentRepository.save(document)

        try {
            const drafts = await this.processor.createChunks(document.storagePath, document.name, document.mimeType, {
                strategy: document.strategy,
                chunkSize: document.chunkSize,
                chunkOverlap: document.chunkOverlap,
            })
            // 切片顺序即数组顺序，直接用下标作为 chunkNo
            const chunks = drafts.map((draft, chunkNo) =>
                this.chunkRepository.create({
                    knowledgeBaseId,
                    documentId: document.id,
                    chunkNo,
                    sourceName: document.name,
                    content: draft.content,
                    charCount: draft.content.length,
                    embedding: null, // 向量化是下一步，这里先留空
                    metadata: draft.metadata,
                })
            )

            // 重切时先清旧切片再写入，保证结果与新参数一致
            await this.chunkRepository.delete({ documentId: document.id })
            await this.chunkRepository.save(chunks)
            document.status = 'chunked'
            document.chunkCount = chunks.length
            document.errorMessage = null
            const chunkedDocument = await this.documentRepository.save(document)
            await this.refreshKnowledgeBaseStats(knowledgeBaseId)
            return { data: this.toDocumentItem(chunkedDocument), success: true }
        } catch (error) {
            // 失败时清理半成品切片，并把原因落到文档上供前端提示
            await this.chunkRepository.delete({ documentId: document.id })
            document.status = 'failed'
            document.chunkCount = 0
            document.errorMessage = error instanceof Error ? error.message : '文档切分失败'
            await this.documentRepository.save(document)
            await this.refreshKnowledgeBaseStats(knowledgeBaseId)
            // 引擎侧错误属于用户可修正的问题（如密钥未配、文件损坏），返回 400
            if (error instanceof AiEngineError) {
                throw new BadRequestException(error.message)
            }
            throw new InternalServerErrorException('文档切分失败')
        }
    }

    /**
     * 向量化文档：对已切分的切片批量求向量，成功后状态置为 completed。
     * 要求文档处于 chunked 状态，避免对未切分内容做无意义调用。
     */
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
            order: { chunkNo: 'ASC', id: 'ASC' }, // 顺序必须与后续按 index 回填向量一致
        })
        if (chunks.length === 0) {
            throw new BadRequestException('文档没有可向量化的切片')
        }

        // 同样先占位，防止重复触发向量化
        document.status = 'embedding'
        document.errorMessage = null
        await this.documentRepository.save(document)

        try {
            // 只有多模态切片才需要带上原图，纯文本切片不读盘
            const hasImageChunk = chunks.some(chunk => chunk.metadata.contentType === 'image')
            const image = hasImageChunk ? await readFile(document.storagePath) : undefined
            const drafts = chunks.map(chunk => ({
                content: chunk.content,
                ...(chunk.metadata.contentType === 'image' && image ? { image, mimeType: document.mimeType } : {}),
                metadata: chunk.metadata,
            }))
            const embeddings = await this.embeddingEngine.embedChunks(drafts)
            // 维度必须一致，否则写入 pgvector 会失败，这里提前拦成业务错误
            const dimensions = embeddings[0]?.length ?? 0
            if (dimensions === 0 || embeddings.some(embedding => embedding.length !== dimensions)) {
                throw new AiEngineError('文档向量化服务返回的向量维度不一致')
            }

            chunks.forEach((chunk, index) => {
                chunk.embedding = embeddings[index] ?? null
            })
            document.status = 'completed'
            document.errorMessage = null

            // 切片与文档状态放在同一事务里提交，避免出现「向量写了但状态没更新」
            const completedDocument = await this.documentRepository.manager.transaction(async manager => {
                await manager.save(ChunkEntity, chunks)
                return manager.save(DocumentEntity, document)
            })
            return { data: this.toDocumentItem(completedDocument), success: true }
        } catch (error) {
            // 失败时回到 chunked，用户可以只重试向量化而不必重新切分
            document.status = 'chunked'
            document.errorMessage = error instanceof Error ? error.message : '文档向量化失败'
            await this.documentRepository.save(document)
            if (error instanceof AiEngineError) {
                throw new BadRequestException(error.message)
            }
            throw new InternalServerErrorException('文档向量化失败')
        }
    }

    /** 删除文档：数据库记录删除后一并清理磁盘文件，磁盘失败不影响结果 */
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

        // 切片由外键级联删除；文件可能已被人工清理，删除失败可忽略
        await unlink(document.storagePath).catch(() => undefined)
        await this.refreshKnowledgeBaseStats(knowledgeBaseId)
        return { id: documentId }
    }

    /** 删除单条切片，并同步文档与知识库的切片计数 */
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

        // 重新统计所属文档剩余切片数，避免计数漂移
        const chunkCount = await this.chunkRepository.count({ where: { documentId: chunk.documentId } })
        await this.documentRepository.update(chunk.documentId, { chunkCount })
        await this.refreshKnowledgeBaseStats(knowledgeBaseId)
        return { id: chunkId }
    }

    /** 启用/停用切片：标记写进 metadata，检索时据此过滤，不物理删除内容 */
    async updateChunkEnabled(user: AuthUser, knowledgeBaseId: number, chunkId: number, enabled: boolean): Promise<ChunkItem> {
        await this.knowledgeBaseService.find(user.id, knowledgeBaseId)
        const chunk = await this.chunkRepository.findOneBy({ id: chunkId, knowledgeBaseId })
        if (!chunk) {
            throw new NotFoundException('切片不存在')
        }

        chunk.metadata = { ...chunk.metadata, enabled } // 浅拷贝后整体赋值，确保 jsonb 被识别为脏数据
        return this.toChunkItem(await this.chunkRepository.save(chunk))
    }

    /** 重新统计知识库的文档数与切片数，每次写操作后调用以保持列表展示实时 */
    private async refreshKnowledgeBaseStats(knowledgeBaseId: number) {
        const [documentCount, chunkCount] = await Promise.all([
            this.documentRepository.count({ where: { knowledgeBaseId } }),
            this.chunkRepository.count({ where: { knowledgeBaseId } }),
        ])
        await this.knowledgeBaseRepository.update(knowledgeBaseId, { documentCount, chunkCount })
    }

    /** 文档实体转契约对象：隐藏存储路径等内部字段，时间统一转 ISO 字符串 */
    private toDocumentItem(document: DocumentEntity): DocumentItem {
        return {
            id: document.id,
            knowledgeBaseId: document.knowledgeBaseId,
            name: normalizeUploadedFileName(document.name), // 历史数据可能是乱码，读取时再兜底修一次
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

    /** 切片实体转契约对象：向量只暴露「是否已生成」，不返回原始数组 */
    private toChunkItem(chunk: ChunkEntity): ChunkItem {
        return {
            id: chunk.id,
            knowledgeBaseId: chunk.knowledgeBaseId,
            documentId: chunk.documentId,
            chunkNo: chunk.chunkNo,
            sourceName: normalizeUploadedFileName(chunk.sourceName),
            content: chunk.content,
            charCount: chunk.charCount,
            embedded: Boolean(chunk.embedding?.length), // 有向量即视为已嵌入
            enabled: chunk.metadata.enabled !== false, // 未显式关闭就默认启用
            metadata: chunk.metadata,
            createdAt: chunk.createdAt.toISOString(),
            updatedAt: chunk.updatedAt.toISOString(),
        }
    }
}
