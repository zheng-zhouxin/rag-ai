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

type AuthenticatedRequest = { user: AuthUser }
type StreamResponse = {
    setHeader(name: string, value: string): void
    flushHeaders?: () => void
    write(chunk: string): void
    end(): void
}

@Controller('service-calls')
@UseGuards(JwtAuthGuard)
export class ServiceCallController {
    constructor(@Inject(ServiceCallService) private readonly serviceCallService: ServiceCallService) {}

    @Get()
    async list(@Request() request: AuthenticatedRequest, @Query() query: ServiceCallListQueryDto): Promise<ServiceCallListResponse> {
        return { data: await this.serviceCallService.list(request.user.id, query.capability), success: true }
    }

    @Post()
    async create(@Request() request: AuthenticatedRequest, @Body() body: CreateServiceCallDto): Promise<ServiceCallResponse> {
        return { data: await this.serviceCallService.create(request.user.id, body), success: true }
    }

    @Post(':serviceCallId/api-keys')
    async createApiKey(
        @Request() request: AuthenticatedRequest,
        @Param('serviceCallId') serviceCallId: string,
        @Body() body: CreateApiKeyDto
    ): Promise<ApiKeyResponse> {
        return { data: await this.serviceCallService.createApiKey(request.user.id, serviceCallId, body), success: true }
    }
}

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

    @Post('retrieval')
    async retrieve(
        @Param('serviceCallId') serviceCallId: string,
        @Headers('authorization') authorization: string | undefined,
        @Body() body: ServiceRetrievalRequestDto
    ): Promise<RetrievalSearchResponse> {
        const context = await this.serviceCallService.authenticate(serviceCallId, extractBearerToken(authorization))
        this.serviceCallService.assertCapability(context.serviceCall, 'retrieval')

        return this.retrievalService.search(context.user, {
            query: body.query,
            ...context.serviceCall.config,
        })
    }

    @Post('chat/stream')
    @HttpCode(200)
    async stream(
        @Param('serviceCallId') serviceCallId: string,
        @Headers('authorization') authorization: string | undefined,
        @Body() body: ServiceChatRequestDto,
        @Res() response: StreamResponse
    ): Promise<void> {
        const context = await this.serviceCallService.authenticate(serviceCallId, extractBearerToken(authorization))
        this.serviceCallService.assertCapability(context.serviceCall, 'knowledge_qa')

        response.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
        response.setHeader('Cache-Control', 'no-cache, no-transform')
        response.setHeader('Connection', 'keep-alive')
        response.flushHeaders?.()

        try {
            writeEvent(response, {
                type: 'metadata',
                requestId: `req_${randomUUID()}`,
                conversationId: body.conversationId ?? `conversation_${randomUUID()}`,
            })

            for await (const event of this.knowledgeQaService.stream(context.user, {
                query: body.query?.trim() || body.message.trim(),
                ...context.serviceCall.config,
            })) {
                writeEvent(response, event)
            }
        } catch (error) {
            writeEvent(response, {
                type: 'error',
                message: error instanceof Error ? error.message : '服务调用失败',
            })
        } finally {
            response.end()
        }
    }
}

const extractBearerToken = (authorization: string | undefined) => {
    const [scheme, token] = authorization?.split(' ') ?? []
    if (scheme !== 'Bearer' || !token) {
        throw new UnauthorizedException('缺少 API Key')
    }
    return token
}

const writeEvent = (response: StreamResponse, event: ServiceCallStreamEvent) => {
    response.write(`event: ${event.type}\n`)
    response.write(`data: ${JSON.stringify(event)}\n\n`)
}
