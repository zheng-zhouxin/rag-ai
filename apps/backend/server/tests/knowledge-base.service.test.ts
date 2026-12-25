import { NotFoundException } from '@nestjs/common'
import type { DeleteResult, Repository } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { KnowledgeBaseEntity } from '../src/entities/knowledge-base.entity.js'
import { KnowledgeBaseService } from '../src/modules/knowledge-base/knowledge-base.service.js'

const timestamp = new Date('2026-08-03T08:00:00.000Z')

const createEntity = (overrides: Partial<KnowledgeBaseEntity> = {}): KnowledgeBaseEntity =>
    ({
        id: 1,
        ownerId: 7,
        name: '课程资料',
        description: 'RAG 课程资料',
        documentCount: 0,
        chunkCount: 0,
        createdAt: timestamp,
        updatedAt: timestamp,
        ...overrides,
    }) as KnowledgeBaseEntity

describe('KnowledgeBaseService', () => {
    const find = vi.fn()
    const findOneBy = vi.fn()
    const create = vi.fn((input: Partial<KnowledgeBaseEntity>) => createEntity(input))
    const save = vi.fn(async (knowledgeBase: KnowledgeBaseEntity) => knowledgeBase)
    const deleteKnowledgeBase = vi.fn()
    const repository = {
        create,
        delete: deleteKnowledgeBase,
        find,
        findOneBy,
        save,
    } as unknown as Repository<KnowledgeBaseEntity>
    const service = new KnowledgeBaseService(repository)

    beforeEach(() => {
        vi.clearAllMocks()
    })

    it('只返回当前用户的知识库', async () => {
        find.mockResolvedValue([createEntity()])

        await expect(service.list(7)).resolves.toEqual([
            expect.objectContaining({ id: 1, name: '课程资料', updatedAt: timestamp.toISOString() }),
        ])
        expect(find).toHaveBeenCalledWith({ where: { ownerId: 7 }, order: { updatedAt: 'DESC' } })
    })

    it('创建知识库时绑定当前用户并规范化空描述', async () => {
        await service.create(7, { name: '课程资料', description: '' })

        expect(create).toHaveBeenCalledWith({ ownerId: 7, name: '课程资料', description: null })
        expect(save).toHaveBeenCalledOnce()
    })

    it('只允许所有者读取和更新知识库', async () => {
        findOneBy.mockResolvedValueOnce(createEntity())

        await expect(service.update(7, 1, { name: '更新后的资料', description: '' })).resolves.toEqual(
            expect.objectContaining({ name: '更新后的资料', description: null })
        )
        expect(findOneBy).toHaveBeenCalledWith({ id: 1, ownerId: 7 })

        findOneBy.mockResolvedValueOnce(null)
        await expect(service.find(8, 1)).rejects.toBeInstanceOf(NotFoundException)
    })

    it('删除时同时匹配知识库和所有者', async () => {
        deleteKnowledgeBase.mockResolvedValueOnce({ affected: 1 } as DeleteResult)
        await expect(service.delete(7, 1)).resolves.toEqual({ id: 1 })
        expect(deleteKnowledgeBase).toHaveBeenCalledWith({ id: 1, ownerId: 7 })

        deleteKnowledgeBase.mockResolvedValueOnce({ affected: 0 } as DeleteResult)
        await expect(service.delete(8, 1)).rejects.toBeInstanceOf(NotFoundException)
    })
})
