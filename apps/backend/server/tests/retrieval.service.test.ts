import { AiEngineError, type EmbeddingEngine } from '@zzx-rag-ai/ai-engine'
import type { Repository } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ChunkEntity } from '../src/entities/chunk.entity.js'
import type { KnowledgeBaseEntity } from '../src/entities/knowledge-base.entity.js'
import type { RetrievalSearchDto } from '../src/modules/retrieval/dto/retrieval-search.dto.js'
import { RetrievalService } from '../src/modules/retrieval/retrieval.service.js'

const input: RetrievalSearchDto = {
    query: ' 课程成绩 ',
    knowledgeBases: [
        { knowledgeBaseId: 1, weight: 1 },
        { knowledgeBaseId: 2, weight: 0.5 },
    ],
    topK: 2,
    minScore: 0.5,
    denseWeight: 0.5,
    rerank: false,
}

describe('RetrievalService', () => {
    const findKnowledgeBases = vi.fn()
    const queryChunks = vi.fn()
    const embedQuery = vi.fn()
    const knowledgeBaseRepository = { find: findKnowledgeBases } as unknown as Repository<KnowledgeBaseEntity>
    const chunkRepository = { query: queryChunks } as unknown as Repository<ChunkEntity>
    const embeddingEngine = { embedQuery } as unknown as EmbeddingEngine
    const service = new RetrievalService(chunkRepository, knowledgeBaseRepository, embeddingEngine)

    beforeEach(() => {
        vi.clearAllMocks()
        findKnowledgeBases.mockResolvedValue([{ id: 1 }, { id: 2 }])
        embedQuery.mockResolvedValue([0.1, 0.2])
        queryChunks.mockResolvedValue([
            {
                chunkId: 11,
                knowledgeBaseId: 1,
                knowledgeBaseName: '课程资料',
                documentId: 21,
                sourceName: 'course.md',
                content: '课程成绩为 100',
                score: 0.8,
                metadata: {},
            },
            {
                chunkId: 12,
                knowledgeBaseId: 2,
                knowledgeBaseName: '考试资料',
                documentId: 22,
                sourceName: 'exam.md',
                content: '考试成绩为 90',
                score: 0.9,
                metadata: {},
            },
            {
                chunkId: 13,
                knowledgeBaseId: 1,
                knowledgeBaseName: '课程资料',
                documentId: 23,
                sourceName: 'student.md',
                content: '学生成绩表',
                score: 0.7,
                metadata: {},
            },
        ])
    })

    it('在用户选择的多个知识库中检索启用且已向量化的切片', async () => {
        const response = await service.search({ id: 7, username: 'demo' }, input)

        expect(findKnowledgeBases).toHaveBeenCalledWith(
            expect.objectContaining({ where: expect.objectContaining({ ownerId: 7 }), select: { id: true } })
        )
        expect(embedQuery).toHaveBeenCalledWith('课程成绩')
        expect(queryChunks).toHaveBeenCalledWith(expect.stringContaining('chunk.embedding IS NOT NULL'), ['[0.1,0.2]', [1, 2], 2])
        expect(queryChunks).toHaveBeenCalledWith(expect.stringContaining("metadata ->> 'enabled'"), expect.any(Array))
        expect(response.data.results).toEqual([
            expect.objectContaining({ chunkId: 11, knowledgeBaseId: 1, score: 0.8 }),
            expect.objectContaining({ chunkId: 13, knowledgeBaseId: 1, score: 0.7 }),
        ])
        expect(response.data.params.knowledgeBases).toEqual(input.knowledgeBases)
    })

    it('知识库权重只影响排序并保留原始余弦相似度', async () => {
        const response = await service.search(
            { id: 7, username: 'demo' },
            {
                ...input,
                topK: 3,
            }
        )

        expect(response.data.results.map(result => ({ chunkId: result.chunkId, score: result.score }))).toEqual([
            { chunkId: 11, score: 0.8 },
            { chunkId: 13, score: 0.7 },
            { chunkId: 12, score: 0.9 },
        ])
    })

    it('所选知识库不属于当前用户时拒绝检索', async () => {
        findKnowledgeBases.mockResolvedValueOnce([{ id: 1 }])

        await expect(service.search({ id: 7, username: 'demo' }, input)).rejects.toThrow('知识库不存在')
        expect(embedQuery).not.toHaveBeenCalled()
        expect(queryChunks).not.toHaveBeenCalled()
    })

    it('查询向量化失败时返回可读错误', async () => {
        embedQuery.mockRejectedValueOnce(new AiEngineError('查询向量化服务请求失败'))

        await expect(service.search({ id: 7, username: 'demo' }, input)).rejects.toThrow('查询向量化服务请求失败')
        expect(queryChunks).not.toHaveBeenCalled()
    })
})
