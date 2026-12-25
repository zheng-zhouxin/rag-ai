import { Body, Controller, HttpCode, Inject, Post, Request, Res, UseGuards } from '@nestjs/common'
import type { AuthUser, KnowledgeQaResponse, KnowledgeQaStreamEvent } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { RetrievalSearchDto } from '../retrieval/dto/retrieval-search.dto.js'
import { KnowledgeQaService } from './knowledge-qa.service.js'

type AuthenticatedRequest = { user: AuthUser }
type StreamResponse = {
    setHeader(name: string, value: string): void
    flushHeaders?: () => void
    write(chunk: string): void
    end(): void
}

const writeEvent = (response: StreamResponse, event: KnowledgeQaStreamEvent) => {
    response.write(`event: ${event.type}\n`)
    response.write(`data: ${JSON.stringify(event)}\n\n`)
}

@Controller('knowledge-qa')
@UseGuards(JwtAuthGuard)
export class KnowledgeQaController {
    constructor(@Inject(KnowledgeQaService) private readonly knowledgeQaService: KnowledgeQaService) {}

    @Post('chat')
    chat(@Request() request: AuthenticatedRequest, @Body() body: RetrievalSearchDto): Promise<KnowledgeQaResponse> {
        return this.knowledgeQaService.chat(request.user, body)
    }

    @Post('chat/stream')
    @HttpCode(200)
    async stream(
        @Request() request: AuthenticatedRequest,
        @Body() body: RetrievalSearchDto,
        @Res() response: StreamResponse
    ): Promise<void> {
        response.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
        response.setHeader('Cache-Control', 'no-cache, no-transform')
        response.setHeader('Connection', 'keep-alive')
        response.flushHeaders?.()

        try {
            for await (const event of this.knowledgeQaService.stream(request.user, body)) {
                writeEvent(response, event)
            }
        } catch (error) {
            writeEvent(response, {
                type: 'error',
                message: error instanceof Error ? error.message : '知识问答服务请求失败',
            })
        } finally {
            response.end()
        }
    }
}
