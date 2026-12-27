import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import { AiEngineError, ChatEngine } from '@zzx-rag-ai/ai-engine'
import type { AuthUser, KnowledgeQaResponse, KnowledgeQaStreamEvent } from '@zzx-rag-ai/contracts'

import type { RetrievalSearchDto } from '../retrieval/dto/retrieval-search.dto.js'
import { RetrievalService } from '../retrieval/retrieval.service.js'

/**
 * 知识问答服务：先检索召回，再把命中内容交给对话引擎生成答案。
 * 提供一次性返回与流式返回两种形态，二者共用同一套检索参数。
 */
@Injectable()
export class KnowledgeQaService {
    constructor(
        @Inject(RetrievalService)
        private readonly retrievalService: RetrievalService,
        @Inject(ChatEngine)
        private readonly chatEngine: ChatEngine
    ) {}

    /** 非流式问答：一次性拿到完整答案与引用来源 */
    async chat(user: AuthUser, input: RetrievalSearchDto): Promise<KnowledgeQaResponse> {
        const retrieval = await this.retrievalService.search(user, input)
        try {
            const answer = await this.chatEngine.answer(retrieval.data.query, retrieval.data.results)
            return {
                data: {
                    query: retrieval.data.query,
                    answer,
                    sources: retrieval.data.results, // 引用来源，前端用于展示角标
                    params: retrieval.data.params,
                },
                success: true,
            }
        } catch (error) {
            // 引擎错误多为可提示用户的原因（密钥、模型不可用），统一转 400
            if (error instanceof AiEngineError) {
                throw new BadRequestException(error.message)
            }
            throw error
        }
    }

    /**
     * 流式问答：先推送一次检索结果，再逐段推送推理与回答增量，最后推送耗时与 token 统计。
     * 调用方负责把事件写成 SSE。
     */
    async *stream(user: AuthUser, input: RetrievalSearchDto): AsyncGenerator<KnowledgeQaStreamEvent> {
        const startedAt = Date.now()
        const retrieval = await this.retrievalService.search(user, input)
        // 第一个事件就把来源给前端，让用户不必等答案就能看到命中了哪些文档
        yield {
            type: 'retrieval',
            query: retrieval.data.query,
            sources: retrieval.data.results,
        }

        let inputTokens: number | null = null
        let outputTokens: number | null = null
        try {
            for await (const event of this.chatEngine.streamAnswer(retrieval.data.query, retrieval.data.results)) {
                if (event.type === 'reasoning') {
                    yield { type: 'reasoning_delta', content: event.content } // 思考过程增量
                } else if (event.type === 'answer') {
                    yield { type: 'answer_delta', content: event.content } // 正式回答增量
                } else {
                    // 剩余类型为用量统计，先暂存，随 done 事件一起返回
                    inputTokens = event.inputTokens
                    outputTokens = event.outputTokens
                }
            }
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw new BadRequestException(error.message)
            }
            throw error
        }

        yield {
            type: 'done',
            stats: {
                durationMs: Date.now() - startedAt, // 含检索在内的端到端耗时
                inputTokens, // 模型不可用时可能为 null
                outputTokens,
            },
        }
    }
}
