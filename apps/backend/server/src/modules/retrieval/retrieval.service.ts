import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { AiEngineError, EmbeddingEngine } from '@zzx-rag-ai/ai-engine'
import type { AuthUser, RetrievalResult, RetrievalSearchResponse } from '@zzx-rag-ai/contracts'
import { In, Repository } from 'typeorm'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import type { RetrievalSearchDto } from './dto/retrieval-search.dto.js'
type RawRetrievalResult = {
    chunkId: number | string
    knowledgeBaseId: number | string
    knowledgeBaseName: string
    documentId: number | string
    sourceName: string
    content: string
    score: number | string
    metadata: Record<string, unknown> | null
}

type RankedRetrievalResult = {
    result: RetrievalResult
    weightedScore: number
}

const clampScore = (score: number) => Math.min(1, Math.max(0, score))

@Injectable()
export class RetrievalService {
    constructor(
        @InjectRepository(ChunkEntity)
        private readonly chunkRepository: Repository<ChunkEntity>,
        @InjectRepository(KnowledgeBaseEntity)
        private readonly knowledgeBaseRepository: Repository<KnowledgeBaseEntity>,
        @Inject(EmbeddingEngine)
        private readonly embeddingEngine: EmbeddingEngine
    ) {}

    async search(user: AuthUser, input: RetrievalSearchDto): Promise<RetrievalSearchResponse> {
        const query = input.query.trim()
        if (!query) {
            throw new BadRequestException('请输入要检索的内容')
        }

        const knowledgeBaseIds = input.knowledgeBases.map(item => item.knowledgeBaseId)
        const ownedKnowledgeBases = await this.knowledgeBaseRepository.find({
            where: { id: In(knowledgeBaseIds), ownerId: user.id },
            select: { id: true },
        })
        if (ownedKnowledgeBases.length !== knowledgeBaseIds.length) {
            throw new NotFoundException('知识库不存在')
        }

        let vector: number[]
        try {
            vector = await this.embeddingEngine.embedQuery(query)
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw new BadRequestException(error.message)
            }
            throw error
        }

        const rows = (await this.chunkRepository.query(
            `
                WITH ranked_chunks AS (
                    SELECT
                        chunk.id AS "chunkId",
                        chunk.knowledge_base_id AS "knowledgeBaseId",
                        knowledge_base.name AS "knowledgeBaseName",
                        chunk.document_id AS "documentId",
                        chunk.source_name AS "sourceName",
                        chunk.content,
                        chunk.metadata,
                        1 - (chunk.embedding <=> $1::vector) AS score,
                        ROW_NUMBER() OVER (
                            PARTITION BY chunk.knowledge_base_id
                            ORDER BY chunk.embedding <=> $1::vector
                        ) AS rank
                    FROM chunks chunk
                    INNER JOIN knowledge_bases knowledge_base ON knowledge_base.id = chunk.knowledge_base_id
                    WHERE chunk.knowledge_base_id = ANY($2::int[])
                      AND chunk.embedding IS NOT NULL
                      AND COALESCE((chunk.metadata ->> 'enabled')::boolean, TRUE)
                )
                SELECT
                    "chunkId",
                    "knowledgeBaseId",
                    "knowledgeBaseName",
                    "documentId",
                    "sourceName",
                    content,
                    metadata,
                    score
                FROM ranked_chunks
                WHERE rank <= $3
            `,
            [`[${vector.join(',')}]`, knowledgeBaseIds, input.topK]
        )) as RawRetrievalResult[]

        const weights = new Map(input.knowledgeBases.map(item => [item.knowledgeBaseId, item.weight]))
        const results = rows
            .map(row => this.toRankedRetrievalResult(row, weights.get(Number(row.knowledgeBaseId)) ?? 1))
            .filter(item => item.result.score >= input.minScore)
            .sort((left, right) => right.weightedScore - left.weightedScore)
            .slice(0, input.topK)
            .map(item => item.result)

        return {
            data: {
                query,
                params: {
                    query,
                    knowledgeBases: input.knowledgeBases,
                    topK: input.topK,
                    minScore: input.minScore,
                    denseWeight: input.denseWeight,
                    rerank: input.rerank,
                    ...(input.rerankModel ? { rerankModel: input.rerankModel } : {}),
                },
                results,
            },
            success: true,
        }
    }

    private toRankedRetrievalResult(row: RawRetrievalResult, weight: number): RankedRetrievalResult {
        const score = clampScore(Number(row.score))
        return {
            result: {
                chunkId: Number(row.chunkId),
                knowledgeBaseId: Number(row.knowledgeBaseId),
                knowledgeBaseName: row.knowledgeBaseName,
                documentId: Number(row.documentId),
                sourceName: row.sourceName,
                content: row.content,
                score: Number(score.toFixed(6)),
                metadata: row.metadata ?? {},
            },
            weightedScore: score * weight,
        }
    }
}
