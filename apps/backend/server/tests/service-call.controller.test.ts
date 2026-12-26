import { UnauthorizedException } from '@nestjs/common'
import type { KnowledgeQaStreamEvent, ServiceCall } from '@zzx-rag-ai/contracts'
import { describe, expect, it, vi } from 'vitest'

import { ServiceCallApiController } from '../src/modules/service-call/service-call.controller.js'

const config = {
    knowledgeBases: [{ knowledgeBaseId: 1, weight: 1 }],
    topK: 5,
    minScore: 0.2,
    denseWeight: 0.5,
    rerank: false,
}

const createServiceCall = (capability: ServiceCall['capability']): ServiceCall => ({
    id: 'svc-1',
    capability,
    name: '测试服务',
    description: null,
    config,
    apiKeys: [],
    createdAt: '2026-08-04T08:00:00.000Z',
    updatedAt: '2026-08-04T08:00:00.000Z',
})

const user = { id: 7, username: 'demo' }

describe('ServiceCallApiController', () => {
    it('拒绝缺失 Bearer API Key 的公开调用', async () => {
        const controller = new ServiceCallApiController({} as never, {} as never, {} as never)

        await expect(controller.retrieve('svc-1', undefined, { query: '测试问题' })).rejects.toBeInstanceOf(UnauthorizedException)
    })

    it('检索接口复用服务创建时固化的配置', async () => {
        const authenticate = vi.fn().mockResolvedValue({ serviceCall: createServiceCall('retrieval'), user })
        const assertCapability = vi.fn()
        const search = vi.fn().mockResolvedValue({
            data: { query: '测试问题', params: { query: '测试问题', ...config }, results: [] },
            success: true,
        })
        const controller = new ServiceCallApiController({ authenticate, assertCapability } as never, { search } as never, {} as never)

        await controller.retrieve('svc-1', 'Bearer mk_test_key', { query: '测试问题' })

        expect(authenticate).toHaveBeenCalledWith('svc-1', 'mk_test_key')
        expect(assertCapability).toHaveBeenCalledWith(expect.objectContaining({ id: 'svc-1' }), 'retrieval')
        expect(search).toHaveBeenCalledWith(user, { query: '测试问题', ...config })
    })

    it('问答接口按顺序输出元数据、检索、思考、答案和统计事件', async () => {
        const authenticate = vi.fn().mockResolvedValue({ serviceCall: createServiceCall('knowledge_qa'), user })
        const assertCapability = vi.fn()
        const events: KnowledgeQaStreamEvent[] = [
            { type: 'retrieval', query: '测试问题', sources: [] },
            { type: 'reasoning_delta', content: '分析资料' },
            { type: 'answer_delta', content: '测试答案' },
            { type: 'done', stats: { durationMs: 100, inputTokens: 10, outputTokens: 5 } },
        ]
        const stream = vi.fn(async function* () {
            yield* events
        })
        const writes: string[] = []
        const response = {
            setHeader: vi.fn(),
            flushHeaders: vi.fn(),
            write: vi.fn((chunk: string) => writes.push(chunk)),
            end: vi.fn(),
        }
        const controller = new ServiceCallApiController({ authenticate, assertCapability } as never, {} as never, { stream } as never)

        await controller.stream('svc-1', 'Bearer mk_test_key', { message: '测试问题', conversationId: 'conversation-1' }, response)

        expect(stream).toHaveBeenCalledWith(user, { query: '测试问题', ...config })
        expect(assertCapability).toHaveBeenCalledWith(expect.objectContaining({ id: 'svc-1' }), 'knowledge_qa')
        expect(response.setHeader).toHaveBeenCalledWith('Content-Type', 'text/event-stream; charset=utf-8')
        expect(response.end).toHaveBeenCalledOnce()
        expect(writes.filter(chunk => chunk.startsWith('event: '))).toEqual([
            'event: metadata\n',
            'event: retrieval\n',
            'event: reasoning_delta\n',
            'event: answer_delta\n',
            'event: done\n',
        ])
        expect(writes.join('')).toContain('"conversationId":"conversation-1"')
    })
})
