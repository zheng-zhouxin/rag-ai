import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { AiEngineError, EmbeddingEngine } from '@zzx-rag-ai/ai-engine'
import type { AuthUser, RetrievalResult, RetrievalSearchResponse } from '@zzx-rag-ai/contracts'
import { In, Repository } from 'typeorm'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import type { RetrievalSearchDto } from './dto/retrieval-search.dto.js'
/** 原生 SQL 返回的原始行：PostgreSQL 的 int/numeric 会以字符串返回，故统一放宽类型 */
type RawRetrievalResult = {
    chunkId: number | string // 切片 id
    knowledgeBaseId: number | string // 所属知识库 id
    knowledgeBaseName: string // 知识库名称，用于展示命中来源
    documentId: number | string // 来源文档 id
    sourceName: string // 原始文件名
    content: string // 切片正文
    score: number | string // 相似度，余弦距离换算而来
    metadata: Record<string, unknown> | null // 结构化元数据，可能为 null
}

/** 打分后的中间结构：同时保留原始结果与加权分数，用于排序 */
type RankedRetrievalResult = {
    result: RetrievalResult // 对外返回的结果项
    weightedScore: number // 相似度 × 知识库权重，仅用于排序
}

// 把相似度夹到 [0, 1]，规避浮点误差导致的越界
const clampScore = (score: number) => Math.min(1, Math.max(0, score))

/**
 * 检索服务：先用向量在候选知识库内做近邻召回，再按权重与阈值收敛结果。
 * 相似度用 pgvector 的余弦距离（<=>）换算成 1 - 距离。
 */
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

    /** 执行检索：校验知识库归属 → 问题向量化 → 每个知识库各取 topK → 加权排序后截断 */
    async search(user: AuthUser, input: RetrievalSearchDto): Promise<RetrievalSearchResponse> {
        const query = input.query.trim()
        if (!query) {
            throw new BadRequestException('请输入要检索的内容')
        }

        const knowledgeBaseIds = input.knowledgeBases.map(item => item.knowledgeBaseId)
        // 只查出属于当前用户的知识库，数量不一致说明存在越权或已删除的 id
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
            // 引擎侧错误多为配置问题，转为 400 让前端能直接提示用户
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
            // 向量以 pgvector 文本格式传入，避免自定义类型映射；rank 按知识库分区保证多库都有召回
            [`[${vector.join(',')}]`, knowledgeBaseIds, input.topK]
        )) as RawRetrievalResult[]

        const weights = new Map(input.knowledgeBases.map(item => [item.knowledgeBaseId, item.weight]))
        const results = rows
            .map(row => this.toRankedRetrievalResult(row, weights.get(Number(row.knowledgeBaseId)) ?? 1))
            .filter(item => item.result.score >= input.minScore) // 先按阈值过滤低质量命中
            .sort((left, right) => right.weightedScore - left.weightedScore) // 再按加权分排序
            .slice(0, input.topK) // 多库合并后统一截断，防止结果过多
            .map(item => item.result)

        return {
            data: {
                query,
                // 回显本次检索参数，便于前端复现与调参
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

    /** 原始行转结果对象：统一转数字、裁剪相似度到 [0,1]，并算出加权分 */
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
                score: Number(score.toFixed(6)), // 保留 6 位，避免浮点噪声影响展示
                metadata: row.metadata ?? {},
            },
            weightedScore: score * weight, // 权重只在排序阶段生效，不改变展示的原始相似度
        }
    }
}
