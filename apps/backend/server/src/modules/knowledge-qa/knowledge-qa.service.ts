import { BadRequestException, Inject, Injectable } from '@nestjs/common'
import { AiEngineError, ChatEngine } from '@zzx-rag-ai/ai-engine'
import type { AuthUser, KnowledgeQaResponse, KnowledgeQaStreamEvent } from '@zzx-rag-ai/contracts'

import type { RetrievalSearchDto } from '../retrieval/dto/retrieval-search.dto.js'
import { RetrievalService } from '../retrieval/retrieval.service.js'

@Injectable()
export class KnowledgeQaService {
    constructor(
        @Inject(RetrievalService)
        private readonly retrievalService: RetrievalService,
        @Inject(ChatEngine)
        private readonly chatEngine: ChatEngine
    ) {}

    async chat(user: AuthUser, input: RetrievalSearchDto): Promise<KnowledgeQaResponse> {
        const retrieval = await this.retrievalService.search(user, input)
        try {
            const answer = await this.chatEngine.answer(retrieval.data.query, retrieval.data.results)
            return {
                data: {
                    query: retrieval.data.query,
                    answer,
                    sources: retrieval.data.results,
                    params: retrieval.data.params,
                },
                success: true,
            }
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw new BadRequestException(error.message)
            }
            throw error
        }
    }

    async *stream(user: AuthUser, input: RetrievalSearchDto): AsyncGenerator<KnowledgeQaStreamEvent> {
        const startedAt = Date.now()
        const retrieval = await this.retrievalService.search(user, input)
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
                    yield { type: 'reasoning_delta', content: event.content }
                } else if (event.type === 'answer') {
                    yield { type: 'answer_delta', content: event.content }
                } else {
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
                durationMs: Date.now() - startedAt,
                inputTokens,
                outputTokens,
            },
        }
    }
}
