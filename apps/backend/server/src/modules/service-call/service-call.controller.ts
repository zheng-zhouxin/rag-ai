import { randomUUID } from 'node:crypto'

import {
    Body,
    Controller,
    Get,
    Headers,
    HttpCode,
    Inject,
    Param,
    Post,
    Query,
    Request,
    Res,
    UnauthorizedException,
    UseGuards,
} from '@nestjs/common'
import type {
    ApiKeyResponse,
    AuthUser,
    RetrievalSearchResponse,
    ServiceCallListResponse,
    ServiceCallResponse,
    ServiceCallStreamEvent,
} from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { KnowledgeQaService } from '../knowledge-qa/knowledge-qa.service.js'
import { RetrievalService } from '../retrieval/retrieval.service.js'
import { CreateApiKeyDto } from './dto/create-api-key.dto.js'
import { CreateServiceCallDto } from './dto/create-service-call.dto.js'
import { ServiceCallListQueryDto } from './dto/service-call-list-query.dto.js'
import { ServiceChatRequestDto } from './dto/service-chat-request.dto.js'
import { ServiceRetrievalRequestDto } from './dto/service-retrieval-request.dto.js'
import { ServiceCallService } from './service-call.service.js'

/** 受保护路由的请求对象：JwtAuthGuard 校验通过后挂上当前用户 */
type AuthenticatedRequest = { user: AuthUser }
/** 只声明用到的原生响应方法，避免依赖具体的 Express 类型 */
type StreamResponse = {
    setHeader(name: string, value: string): void
    flushHeaders?: () => void // 部分适配器没有该方法，故声明为可选
    write(chunk: string): void
    end(): void
}

/** 服务调用管理接口：面向登录用户，用于创建服务与签发密钥 */
@Controller('service-calls')
@UseGuards(JwtAuthGuard)
export class ServiceCallController {
    constructor(@Inject(ServiceCallService) private readonly serviceCallService: ServiceCallService) {}

    /** 列表：可选按能力类型过滤 */
    @Get()
    async list(@Request() request: AuthenticatedRequest, @Query() query: ServiceCallListQueryDto): Promise<ServiceCallListResponse> {
        return { data: await this.serviceCallService.list(request.user.id, query.capability), success: true }
    }

    /** 新建服务调用：能力类型 + 检索配置 */
    @Post()
    async create(@Request() request: AuthenticatedRequest, @Body() body: CreateServiceCallDto): Promise<ServiceCallResponse> {
        return { data: await this.serviceCallService.create(request.user.id, body), success: true }
    }

    /** 签发 API Key：返回明文，供用户复制到自己的系统里使用 */
    @Post(':serviceCallId/api-keys')
    async createApiKey(
        @Request() request: AuthenticatedRequest,
        @Param('serviceCallId') serviceCallId: string,
        @Body() body: CreateApiKeyDto
    ): Promise<ApiKeyResponse> {
        return { data: await this.serviceCallService.createApiKey(request.user.id, serviceCallId, body), success: true }
    }
}

/**
 * 对外调用接口：不走登录态，而是用服务 id + API Key 鉴权，
 * 检索参数直接取服务保存的配置，调用方只需传问题。
 */
@Controller('service-calls/:serviceCallId')
export class ServiceCallApiController {
    constructor(
        @Inject(ServiceCallService)
        private readonly serviceCallService: ServiceCallService,
        @Inject(RetrievalService)
        private readonly retrievalService: RetrievalService,
        @Inject(KnowledgeQaService)
        private readonly knowledgeQaService: KnowledgeQaService
    ) {}

    /** 检索能力：返回召回切片，以服务配置中的知识库与权重执行 */
    @Post('retrieval')
    async retrieve(
        @Param('serviceCallId') serviceCallId: string,
        @Headers('authorization') authorization: string | undefined,
        @Body() body: ServiceRetrievalRequestDto
    ): Promise<RetrievalSearchResponse> {
        const context = await this.serviceCallService.authenticate(serviceCallId, extractBearerToken(authorization))
        this.serviceCallService.assertCapability(context.serviceCall, 'retrieval') // 能力不匹配直接 404

        return this.retrievalService.search(context.user, {
            query: body.query,
            ...context.serviceCall.config, // 服务端保存的配置优先，调用方无法覆盖
        })
    }

    /** 问答能力（流式）：先发 metadata，再推检索与回答增量，最后 done */
    @Post('chat/stream')
    @HttpCode(200)
    async stream(
        @Param('serviceCallId') serviceCallId: string,
        @Headers('authorization') authorization: string | undefined,
        @Body() body: ServiceChatRequestDto,
        @Res() response: StreamResponse
    ): Promise<void> {
        // 鉴权失败在写响应头之前抛出，仍能返回标准 401
        const context = await this.serviceCallService.authenticate(serviceCallId, extractBearerToken(authorization))
        this.serviceCallService.assertCapability(context.serviceCall, 'knowledge_qa')

        response.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
        response.setHeader('Cache-Control', 'no-cache, no-transform') // 禁止代理缓冲，保证增量实时可见
        response.setHeader('Connection', 'keep-alive')
        response.flushHeaders?.()

        try {
            // 元事件携带请求 id 与会话 id，未传会话 id 时新建，便于调用方串联多轮
            writeEvent(response, {
                type: 'metadata',
                requestId: `req_${randomUUID()}`,
                conversationId: body.conversationId ?? `conversation_${randomUUID()}`,
            })

            for await (const event of this.knowledgeQaService.stream(context.user, {
                query: body.query?.trim() || body.message.trim(), // 兼容 message / query 两种入参
                ...context.serviceCall.config,
            })) {
                writeEvent(response, event)
            }
        } catch (error) {
            // 响应头已发出，只能以 error 事件告知失败原因
            writeEvent(response, {
                type: 'error',
                message: error instanceof Error ? error.message : '服务调用失败',
            })
        } finally {
            response.end()
        }
    }
}

/** 从 Authorization 头取 Bearer token；格式不对直接 401 */
const extractBearerToken = (authorization: string | undefined) => {
    const [scheme, token] = authorization?.split(' ') ?? []
    if (scheme !== 'Bearer' || !token) {
        throw new UnauthorizedException('缺少 API Key')
    }
    return token
}

/** 按 SSE 规范写一条事件：event 行声明类型，data 行携带完整 JSON，空行结束 */
const writeEvent = (response: StreamResponse, event: ServiceCallStreamEvent) => {
    response.write(`event: ${event.type}\n`)
    response.write(`data: ${JSON.stringify(event)}\n\n`)
}
