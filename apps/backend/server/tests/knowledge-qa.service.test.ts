import { BadRequestException } from '@nestjs/common'
import { AiEngineError, type ChatEngine } from '@zzx-rag-ai/ai-engine'
import type { RetrievalSearchResponse } from '@zzx-rag-ai/contracts'
import { describe, expect, it, vi } from 'vitest'

import { KnowledgeQaService } from '../src/modules/knowledge-qa/knowledge-qa.service.js'
import type { RetrievalSearchDto } from '../src/modules/retrieval/dto/retrieval-search.dto.js'
import type { RetrievalService } from '../src/modules/retrieval/retrieval.service.js'

const input = {
    query: '张三 的成绩是多少？',
    knowledgeBases: [{ knowledgeBaseId: 1, weight: 1 }],
    topK: 5,
    minScore: 0,
    denseWeight: 0.5,
    rerank: false,
} as RetrievalSearchDto

const retrieval = {
    data: {
        query: input.query,
        params: input,
        results: [
            {
                chunkId: 11,
                knowledgeBaseId: 1,
                knowledgeBaseName: '学员知识库',
                documentId: 2,
                sourceName: '学员表.xlsx',
                content: '姓名：张三，成绩：100',
                score: 0.99,
                metadata: {},
            },
        ],
    },
    success: true,
} satisfies RetrievalSearchResponse

describe('KnowledgeQaService', () => {
    it('检索多知识库内容并交给问答引擎生成回答', async () => {
        const search = vi.fn().mockResolvedValue(retrieval)
        const answer = vi.fn().mockResolvedValue('张三 的成绩是 100 分。[资料1]')
        const service = new KnowledgeQaService({ search } as unknown as RetrievalService, { answer } as unknown as ChatEngine)

        await expect(service.chat({ id: 9, username: 'demo' }, input)).resolves.toEqual({
            data: {
                query: input.query,
                answer: '张三 的成绩是 100 分。[资料1]',
                sources: retrieval.data.results,
                params: input,
            },
            success: true,
        })
        expect(search).toHaveBeenCalledWith({ id: 9, username: 'demo' }, input)
        expect(answer).toHaveBeenCalledWith(input.query, retrieval.data.results)
    })

    it('将问答引擎错误转换为可读的请求错误', async () => {
        const service = new KnowledgeQaService(
            { search: vi.fn().mockResolvedValue(retrieval) } as unknown as RetrievalService,
            { answer: vi.fn().mockRejectedValue(new AiEngineError('知识问答模型请求失败')) } as unknown as ChatEngine
        )

        await expect(service.chat({ id: 9, username: 'demo' }, input)).rejects.toBeInstanceOf(BadRequestException)
    })

    it('按检索、推理、回答和统计的顺序生成流式事件', async () => {
        const streamAnswer = vi.fn(() =>
            (async function* () {
                yield { type: 'reasoning' as const, content: '先定位成绩资料。' }
                yield { type: 'answer' as const, content: '张三 的成绩是 100 分。[资料1]' }
                yield { type: 'usage' as const, inputTokens: 128, outputTokens: 32 }
            })()
        )
        const service = new KnowledgeQaService(
            { search: vi.fn().mockResolvedValue(retrieval) } as unknown as RetrievalService,
            { streamAnswer } as unknown as ChatEngine
        )
        const events = []

        for await (const event of service.stream({ id: 9, username: 'demo' }, input)) {
            events.push(event)
        }

        expect(events).toEqual([
            {
                type: 'retrieval',
                query: input.query,
                sources: retrieval.data.results,
            },
            { type: 'reasoning_delta', content: '先定位成绩资料。' },
            { type: 'answer_delta', content: '张三 的成绩是 100 分。[资料1]' },
            {
                type: 'done',
                stats: {
                    durationMs: expect.any(Number),
                    inputTokens: 128,
                    outputTokens: 32,
                },
            },
        ])
        expect(streamAnswer).toHaveBeenCalledWith(input.query, retrieval.data.results)
    })
})
