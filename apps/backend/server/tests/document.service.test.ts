import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { ConfigService } from '@nestjs/config'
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

    const createService = () => {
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
        const documentRepository = {
            create: createDocument,
            save: saveDocument,
            count: vi.fn().mockResolvedValue(1),
        } as unknown as Repository<DocumentEntity>
        const chunkRepository = {
            count: vi.fn().mockResolvedValue(1),
            find: vi.fn().mockResolvedValue([]),
        } as unknown as Repository<ChunkEntity>
        const knowledgeBaseRepository = {
            update: vi.fn().mockResolvedValue({ affected: 1 }),
        } as unknown as Repository<KnowledgeBaseEntity>
        const knowledgeBaseService = { find: vi.fn().mockResolvedValue({ id: 7 }) } as unknown as KnowledgeBaseService
        const config = { get: vi.fn(() => storageRoot) } as unknown as ConfigService
        const service = new DocumentService(documentRepository, chunkRepository, knowledgeBaseRepository, knowledgeBaseService, config)

        return { service, document, saveDocument, chunkRepository }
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
})
