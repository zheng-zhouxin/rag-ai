import { Body, Controller, Inject, Post, Request, UseGuards } from '@nestjs/common'
import type { AuthUser, RetrievalSearchResponse } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { RetrievalSearchDto } from './dto/retrieval-search.dto.js'
import { RetrievalService } from './retrieval.service.js'

type AuthenticatedRequest = { user: AuthUser }

@Controller('retrieval')
@UseGuards(JwtAuthGuard)
export class RetrievalController {
    constructor(@Inject(RetrievalService) private readonly retrievalService: RetrievalService) {}

    @Post('search')
    search(@Request() request: AuthenticatedRequest, @Body() body: RetrievalSearchDto): Promise<RetrievalSearchResponse> {
        return this.retrievalService.search(request.user, body)
    }
}
