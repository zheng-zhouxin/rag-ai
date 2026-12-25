import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { ConfigService } from '@nestjs/config'
import { AiEngineError, type DocumentChunkDraft, type DocumentProcessor, type EmbeddingEngine } from '@zzx-rag-ai/ai-engine'
import type { Repository } from 'typeorm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ChunkEntity } from '../src/entities/chunk.entity.js'
import type { DocumentEntity } from '../src/entities/document.entity.js'
import type { KnowledgeBaseEntity } from '../src/entities/knowledge-base.entity.js'
import { DocumentService } from '../src/modules/document/document.service.js'
import type { UploadDocumentDto } from '../src/modules/document/dto/upload-document.dto.js'
import type { KnowledgeBaseService } from '../src/modules/knowledge-base/knowledge-base.service.js'

const timestamp = new Date('2026-08-03T08:00:00.000Z')

describe('DocumentService', () => {
    let storageRoot: string

    beforeEach(async () => {
        storageRoot = await mkdtemp(path.join(os.tmpdir(), 'zzx-document-'))
    })

    afterEach(async () => {
        await rm(storageRoot, { recursive: true, force: true })
    })

    const createService = (
        processorResult: DocumentChunkDraft[] | Error = [{ content: '课程内容', metadata: { loader: 'text' } }],
        embeddingResult: number[][] | Error = [[0.1, 0.2, 0.3]]
    ) => {
        const document = {
            id: 1,
            knowledgeBaseId: 7,
            name: 'notes.md',
            storagePath: '',
            mimeType: 'text/markdown',
            fileSize: 5,
            status: 'pending',
            strategy: 'intelligent',
            chunkSize: 1000,
            chunkOverlap: 100,
            chunkCount: 0,
            importType: '本地上传',
            errorMessage: null,
            createdAt: timestamp,
            updatedAt: timestamp,
        } as DocumentEntity
        const createDocument = vi.fn((input: Partial<DocumentEntity>) => ({ ...document, ...input }) as DocumentEntity)
        const saveDocument = vi.fn(async (value: DocumentEntity) => value)
        const removeDocument = vi.fn().mockResolvedValue({ affected: 1 })
        const updateDocument = vi.fn().mockResolvedValue({ affected: 1 })
        const managerSave = vi.fn(async (_target: unknown, value: DocumentEntity | ChunkEntity[]) => value)
        const transaction = vi.fn(async (operation: (manager: { save: typeof managerSave }) => Promise<DocumentEntity>) =>
            operation({ save: managerSave })
        )
        const documentRepository = {
            create: createDocument,
            save: saveDocument,
            count: vi.fn().mockResolvedValue(1),
            findOneBy: vi.fn().mockResolvedValue(document),
            delete: removeDocument,
            update: updateDocument,
            manager: { transaction },
        } as unknown as Repository<DocumentEntity>
        const chunk = {
            id: 10,
            knowledgeBaseId: 7,
            documentId: 1,
            chunkNo: 0,
            sourceName: 'notes.md',
            content: '课程内容',
            charCount: 4,
            embedding: null,
            metadata: {},
            createdAt: timestamp,
            updatedAt: timestamp,
        } as ChunkEntity
        const createChunk = vi.fn((input: Partial<ChunkEntity>) => input as ChunkEntity)
        const saveChunks = vi.fn(async (value: ChunkEntity | ChunkEntity[]) => value)
        const deleteChunks = vi.fn().mockResolvedValue({ affected: 1 })
        const chunkRepository = {
            count: vi.fn().mockResolvedValue(1),
            find: vi.fn().mockResolvedValue([chunk]),
            findOneBy: vi.fn().mockResolvedValue(chunk),
            create: createChunk,
            save: saveChunks,
            delete: deleteChunks,
        } as unknown as Repository<ChunkEntity>
        const knowledgeBaseRepository = {
            update: vi.fn().mockResolvedValue({ affected: 1 }),
        } as unknown as Repository<KnowledgeBaseEntity>
        const knowledgeBaseService = { find: vi.fn().mockResolvedValue({ id: 7 }) } as unknown as KnowledgeBaseService
        const config = { get: vi.fn(() => storageRoot) } as unknown as ConfigService
        const createChunks = vi.fn(async () => {
            if (processorResult instanceof Error) {
                throw processorResult
            }
            return processorResult
        })
        const processor = { createChunks } as unknown as DocumentProcessor
        const embedChunks = vi.fn(async () => {
            if (embeddingResult instanceof Error) {
                throw embeddingResult
            }
            return embeddingResult
        })
        const embeddingEngine = { embedChunks } as unknown as EmbeddingEngine
        const service = new DocumentService(
            documentRepository,
            chunkRepository,
            knowledgeBaseRepository,
            knowledgeBaseService,
            config,
            processor,
            embeddingEngine
        )

        return {
            service,
            document,
            chunk,
            saveDocument,
            removeDocument,
            updateDocument,
            chunkRepository,
            createChunks,
            createChunk,
            saveChunks,
            deleteChunks,
            embedChunks,
            managerSave,
            transaction,
        }
    }

    const uploadOptions: UploadDocumentDto = {
        strategy: 'intelligent',
        chunkSize: 1000,
        chunkOverlap: 100,
    }

    const uploadFile = {
        originalname: 'notes.md',
        encoding: '7bit',
        mimetype: 'text/markdown',
        size: 5,
        buffer: Buffer.from('hello'),
    } as Express.Multer.File

    it('恢复 multipart 中按 Latin-1 传递的 UTF-8 文件名', async () => {
        const { service, saveDocument } = createService()
        const originalName = '课程资料.md'
        const encodedName = Buffer.from(originalName, 'utf8').toString('latin1')

        const response = await service.uploadDocument(
            { id: 9, username: 'demo' },
            7,
            { ...uploadFile, originalname: encodedName },
            uploadOptions
        )

        expect(response.data.name).toBe(originalName)
        expect(saveDocument).toHaveBeenCalledWith(expect.objectContaining({ name: originalName }))
    })

    it('保存原始文件并创建待处理文档记录', async () => {
        const { service, document, saveDocument, chunkRepository } = createService()

        const response = await service.uploadDocument({ id: 9, username: 'demo' }, 7, uploadFile, uploadOptions)
        const storedFiles = await readdir(storageRoot)

        expect(response.data).toMatchObject({ id: 1, status: 'pending', chunkCount: 0 })
        expect(storedFiles).toHaveLength(1)
        await expect(readFile(path.join(storageRoot, storedFiles[0] ?? ''))).resolves.toEqual(uploadFile.buffer)
        expect(document.status).toBe('pending')
        expect(saveDocument).toHaveBeenCalledWith(
            expect.objectContaining({ status: 'pending', strategy: 'intelligent', chunkSize: 1000, chunkOverlap: 100 })
        )
        expect(chunkRepository.find).not.toHaveBeenCalled()
    })

    it('从已存储文档生成切片并更新状态', async () => {
        const { service, document, createChunks, createChunk, saveChunks, deleteChunks } = createService()

        const response = await service.processDocument({ id: 9, username: 'demo' }, 7, 1)

        expect(createChunks).toHaveBeenCalledWith(document.storagePath, document.name, document.mimeType, {
            strategy: 'intelligent',
            chunkSize: 1000,
            chunkOverlap: 100,
        })
        expect(deleteChunks).toHaveBeenCalledWith({ documentId: 1 })
        expect(createChunk).toHaveBeenCalledWith(
            expect.objectContaining({ content: '课程内容', chunkNo: 0, embedding: null, metadata: { loader: 'text' } })
        )
        expect(saveChunks).toHaveBeenCalledOnce()
        expect(response.data).toMatchObject({ id: 1, status: 'chunked', chunkCount: 1 })
    })

    it('向量化切片并通过 PGVector 列持久化', async () => {
        const { service, document, chunk, embedChunks, managerSave, transaction } = createService()
        document.status = 'chunked'

        const response = await service.vectorizeDocument({ id: 9, username: 'demo' }, 7, 1)

        expect(embedChunks).toHaveBeenCalledWith([{ content: '课程内容', metadata: {} }])
        expect(chunk.embedding).toEqual([0.1, 0.2, 0.3])
        expect(transaction).toHaveBeenCalledOnce()
        expect(managerSave).toHaveBeenCalledWith(expect.anything(), [expect.objectContaining({ id: 10, embedding: [0.1, 0.2, 0.3] })])
        expect(response.data).toMatchObject({ id: 1, status: 'completed', errorMessage: null })
    })

    it('向量化失败时保留切片并回退到可重试状态', async () => {
        const { service, document, deleteChunks, transaction } = createService(undefined, new AiEngineError('文档向量化服务请求失败'))
        document.status = 'chunked'

        await expect(service.vectorizeDocument({ id: 9, username: 'demo' }, 7, 1)).rejects.toThrow('文档向量化服务请求失败')

        expect(deleteChunks).not.toHaveBeenCalled()
        expect(transaction).not.toHaveBeenCalled()
        expect(document).toMatchObject({ status: 'chunked', errorMessage: '文档向量化服务请求失败' })
    })

    it('文档加载失败时记录失败状态', async () => {
        const { service, document, saveDocument, deleteChunks } = createService(new AiEngineError('文档没有可处理的文本内容'))

        await expect(service.processDocument({ id: 9, username: 'demo' }, 7, 1)).rejects.toThrow('文档没有可处理的文本内容')
        expect(deleteChunks).toHaveBeenCalledWith({ documentId: 1 })
        expect(document).toMatchObject({ status: 'failed', chunkCount: 0, errorMessage: '文档没有可处理的文本内容' })
        expect(saveDocument).toHaveBeenLastCalledWith(document)
    })

    it('删除文档记录、关联切片和本地文件', async () => {
        const { service, document, removeDocument } = createService()
        document.storagePath = path.join(storageRoot, 'notes.md')
        await writeFile(document.storagePath, 'hello')

        await expect(service.deleteDocument({ id: 9, username: 'demo' }, 7, 1)).resolves.toEqual({ id: 1 })

        expect(removeDocument).toHaveBeenCalledWith({ id: 1, knowledgeBaseId: 7 })
        await expect(readFile(document.storagePath)).rejects.toThrow()
    })

    it('删除单个切片并同步文档切片数', async () => {
        const { service, deleteChunks, updateDocument } = createService()

        await expect(service.deleteChunk({ id: 9, username: 'demo' }, 7, 10)).resolves.toEqual({ id: 10 })

        expect(deleteChunks).toHaveBeenCalledWith({ id: 10, knowledgeBaseId: 7 })
        expect(updateDocument).toHaveBeenCalledWith(1, { chunkCount: 1 })
    })

    it('在 metadata 中持久化切片启用状态', async () => {
        const { service, chunk, saveChunks } = createService()

        const response = await service.updateChunkEnabled({ id: 9, username: 'demo' }, 7, 10, false)

        expect(saveChunks).toHaveBeenCalledWith(expect.objectContaining({ id: 10, metadata: { enabled: false } }))
        expect(response).toMatchObject({ id: 10, enabled: false, metadata: { enabled: false } })
        expect(chunk.metadata).toEqual({ enabled: false })
    })
})
