import { Body, Controller, HttpCode, Inject, Post, Request, Res, UseGuards } from '@nestjs/common'
import type { AuthUser, KnowledgeQaResponse, KnowledgeQaStreamEvent } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { RetrievalSearchDto } from '../retrieval/dto/retrieval-search.dto.js'
import { KnowledgeQaService } from './knowledge-qa.service.js'

/** 受保护路由的请求对象：JwtAuthGuard 校验通过后挂上当前用户 */
type AuthenticatedRequest = { user: AuthUser }
/** 只声明用到的原生响应方法，避免依赖具体的 Express 类型 */
type StreamResponse = {
    setHeader(name: string, value: string): void
    flushHeaders?: () => void // 部分适配器没有该方法，故声明为可选
    write(chunk: string): void
    end(): void
}

/** 按 SSE 规范写一条事件：event 行声明类型，data 行携带完整 JSON */
const writeEvent = (response: StreamResponse, event: KnowledgeQaStreamEvent) => {
    response.write(`event: ${event.type}\n`)
    response.write(`data: ${JSON.stringify(event)}\n\n`) // 空行表示事件结束
}

/** 知识问答接口：一次性问答与 SSE 流式问答 */
@Controller('knowledge-qa')
@UseGuards(JwtAuthGuard)
export class KnowledgeQaController {
    constructor(@Inject(KnowledgeQaService) private readonly knowledgeQaService: KnowledgeQaService) {}

    /** 非流式问答：直接返回完整答案 */
    @Post('chat')
    chat(@Request() request: AuthenticatedRequest, @Body() body: RetrievalSearchDto): Promise<KnowledgeQaResponse> {
        return this.knowledgeQaService.chat(request.user, body)
    }

    /** 流式问答：手动接管响应，逐段写出 SSE 事件，失败时以 error 事件兜底 */
    @Post('chat/stream')
    @HttpCode(200) // POST 默认 201，这里语义上是查询，固定为 200
    async stream(
        @Request() request: AuthenticatedRequest,
        @Body() body: RetrievalSearchDto,
        @Res() response: StreamResponse
    ): Promise<void> {
        response.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
        response.setHeader('Cache-Control', 'no-cache, no-transform') // 禁止代理缓冲，保证增量实时可见
        response.setHeader('Connection', 'keep-alive')
        response.flushHeaders?.() // 立即把响应头推给客户端，避免被判定为超时

        try {
            for await (const event of this.knowledgeQaService.stream(request.user, body)) {
                writeEvent(response, event)
            }
        } catch (error) {
            // 响应头已发出，无法再改状态码，只能把错误作为事件下发
            writeEvent(response, {
                type: 'error',
                message: error instanceof Error ? error.message : '知识问答服务请求失败',
            })
        } finally {
            response.end() // 无论成功失败都要关闭连接，否则前端会一直等待
        }
    }
}
