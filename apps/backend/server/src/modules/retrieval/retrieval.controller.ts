import { Body, Controller, Inject, Post, Request, UseGuards } from '@nestjs/common'
import type { AuthUser, RetrievalSearchResponse } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { RetrievalSearchDto } from './dto/retrieval-search.dto.js'
import { RetrievalService } from './retrieval.service.js'

/** 受保护路由的请求对象：JwtAuthGuard 校验通过后挂上当前用户 */
type AuthenticatedRequest = { user: AuthUser }

/** 检索接口：目前只暴露一次同步检索 */
@Controller('retrieval')
@UseGuards(JwtAuthGuard)
export class RetrievalController {
    constructor(@Inject(RetrievalService) private readonly retrievalService: RetrievalService) {}

    /** 检索：按知识库权重加权排序后返回命中的切片 */
    @Post('search')
    search(@Request() request: AuthenticatedRequest, @Body() body: RetrievalSearchDto): Promise<RetrievalSearchResponse> {
        return this.retrievalService.search(request.user, body)
    }
}
