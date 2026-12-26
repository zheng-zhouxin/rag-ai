import type { Repository } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ApiKeyEntity } from '../src/entities/api-key.entity.js'
import type { KnowledgeBaseEntity } from '../src/entities/knowledge-base.entity.js'
import type { ServiceCallEntity } from '../src/entities/service-call.entity.js'
import { ServiceCallService } from '../src/modules/service-call/service-call.service.js'

const timestamp = new Date('2026-08-04T08:00:00.000Z')
const config = {
    knowledgeBases: [{ knowledgeBaseId: 1, weight: 1 }],
    topK: 5,
    minScore: 0.2,
    denseWeight: 0.5,
    rerank: false,
}

const createServiceCallEntity = (overrides: Partial<ServiceCallEntity> = {}) =>
    ({
        id: 'svc-1',
        ownerId: 7,
        owner: { id: 7, username: 'demo' },
        capability: 'knowledge_qa',
        name: '知识问答服务',
        description: '提供问答能力',
        config,
        apiKeys: [],
        createdAt: timestamp,
        updatedAt: timestamp,
        ...overrides,
    }) as ServiceCallEntity

const createApiKeyEntity = (overrides: Partial<ApiKeyEntity> = {}) =>
    ({
        id: 'key-1',
        serviceCallId: 'svc-1',
        name: '默认 API Key',
        key: 'mk_test_key',
        creator: 'demo',
        createdAt: timestamp,
        updatedAt: timestamp,
        ...overrides,
    }) as ApiKeyEntity

describe('ServiceCallService', () => {
    const findServiceCalls = vi.fn()
    const countServiceCalls = vi.fn()
    const findServiceCall = vi.fn()
    const createServiceCall = vi.fn((input: Partial<ServiceCallEntity>) => createServiceCallEntity(input))
    const saveServiceCall = vi.fn(async (serviceCall: ServiceCallEntity) => serviceCall)
    const serviceCallRepository = {
        create: createServiceCall,
        find: findServiceCalls,
        count: countServiceCalls,
        findOne: findServiceCall,
        save: saveServiceCall,
    } as unknown as Repository<ServiceCallEntity>

    const findApiKey = vi.fn()
    const createApiKey = vi.fn((input: Partial<ApiKeyEntity>) => createApiKeyEntity(input))
    const saveApiKey = vi.fn(async (apiKey: ApiKeyEntity) => apiKey)
    const apiKeyRepository = {
        create: createApiKey,
        findOne: findApiKey,
        save: saveApiKey,
    } as unknown as Repository<ApiKeyEntity>

    const findKnowledgeBases = vi.fn()
    const knowledgeBaseRepository = { find: findKnowledgeBases } as unknown as Repository<KnowledgeBaseEntity>
    const service = new ServiceCallService(serviceCallRepository, apiKeyRepository, knowledgeBaseRepository)

    beforeEach(() => {
        vi.clearAllMocks()
        findKnowledgeBases.mockResolvedValue([{ id: 1 }])
        countServiceCalls.mockResolvedValue(0)
    })

    it('按当前用户和能力类型列出持久化服务', async () => {
        findServiceCalls.mockResolvedValue([createServiceCallEntity({ apiKeys: [createApiKeyEntity()] })])

        await expect(service.list(7, 'knowledge_qa')).resolves.toEqual([
            expect.objectContaining({
                id: 'svc-1',
                capability: 'knowledge_qa',
                apiKeys: [expect.objectContaining({ key: 'mk_test_key' })],
            }),
        ])
        expect(findServiceCalls).toHaveBeenCalledWith({
            where: { ownerId: 7, capability: 'knowledge_qa' },
            relations: { apiKeys: true },
            order: { updatedAt: 'DESC' },
        })
    })

    it('创建服务时校验知识库归属并固化当前配置', async () => {
        await service.create(7, {
            capability: 'knowledge_qa',
            name: ' 知识问答服务 ',
            description: ' 提供问答能力 ',
            config,
        })

        expect(findKnowledgeBases).toHaveBeenCalledWith({
            where: expect.objectContaining({ ownerId: 7 }),
            select: { id: true },
        })
        expect(createServiceCall).toHaveBeenCalledWith(
            expect.objectContaining({ ownerId: 7, name: '知识问答服务', description: '提供问答能力', config })
        )
    })

    it('按能力限制每个用户最多创建五个服务', async () => {
        countServiceCalls.mockResolvedValue(5)

        await expect(
            service.create(7, {
                capability: 'knowledge_qa',
                name: '第六个服务',
                config,
            })
        ).rejects.toThrow('每类服务调用最多创建 5 个')
        expect(findKnowledgeBases).not.toHaveBeenCalled()
    })

    it('为当前用户的服务生成独立 API Key', async () => {
        findServiceCall.mockResolvedValue(createServiceCallEntity())

        await expect(service.createApiKey(7, 'svc-1', { name: '业务系统' })).resolves.toEqual(
            expect.objectContaining({ serviceCallId: 'svc-1', name: '业务系统', creator: 'demo', key: expect.stringMatching(/^mk_/) })
        )
        expect(saveApiKey).toHaveBeenCalledOnce()
    })

    it('通过 API Key 恢复服务配置和所属用户', async () => {
        findApiKey.mockResolvedValue(createApiKeyEntity())
        findServiceCall.mockResolvedValue(createServiceCallEntity())

        await expect(service.authenticate('svc-1', 'mk_test_key')).resolves.toEqual({
            serviceCall: expect.objectContaining({ id: 'svc-1', config }),
            user: { id: 7, username: 'demo' },
        })

        findApiKey.mockResolvedValueOnce(null)
        await expect(service.authenticate('svc-1', 'invalid')).rejects.toThrow('API Key 无效')
    })
})
