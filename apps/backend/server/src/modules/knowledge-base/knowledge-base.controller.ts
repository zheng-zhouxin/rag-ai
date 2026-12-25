import { Body, Controller, Delete, Get, Inject, Param, ParseIntPipe, Patch, Post, Request, UseGuards } from '@nestjs/common'
import type { AuthUser, DeleteKnowledgeBaseResponse, KnowledgeBaseListResponse, KnowledgeBaseResponse } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto.js'
import { UpdateKnowledgeBaseDto } from './dto/update-knowledge-base.dto.js'
import { KnowledgeBaseService } from './knowledge-base.service.js'

type AuthenticatedRequest = {
    user: AuthUser
}

@Controller('knowledge-bases')
@UseGuards(JwtAuthGuard)
export class KnowledgeBaseController {
    constructor(@Inject(KnowledgeBaseService) private readonly knowledgeBaseService: KnowledgeBaseService) {}

    @Get()
    async list(@Request() request: AuthenticatedRequest): Promise<KnowledgeBaseListResponse> {
        return { data: await this.knowledgeBaseService.list(request.user.id), success: true }
    }

    @Get(':id')
    async find(@Request() request: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number): Promise<KnowledgeBaseResponse> {
        return { data: await this.knowledgeBaseService.find(request.user.id, id), success: true }
    }

    @Post()
    async create(@Request() request: AuthenticatedRequest, @Body() body: CreateKnowledgeBaseDto): Promise<KnowledgeBaseResponse> {
        return { data: await this.knowledgeBaseService.create(request.user.id, body), success: true }
    }

    @Patch(':id')
    async update(
        @Request() request: AuthenticatedRequest,
        @Param('id', ParseIntPipe) id: number,
        @Body() body: UpdateKnowledgeBaseDto
    ): Promise<KnowledgeBaseResponse> {
        return { data: await this.knowledgeBaseService.update(request.user.id, id, body), success: true }
    }

    @Delete(':id')
    async delete(@Request() request: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number): Promise<DeleteKnowledgeBaseResponse> {
        return { data: await this.knowledgeBaseService.delete(request.user.id, id), success: true }
    }
}
