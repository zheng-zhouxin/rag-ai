import { Body, Controller, Delete, Get, Inject, Param, ParseIntPipe, Patch, Post, Request, UseGuards } from '@nestjs/common'
import type { AuthUser, DeleteKnowledgeBaseResponse, KnowledgeBaseListResponse, KnowledgeBaseResponse } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto.js'
import { UpdateKnowledgeBaseDto } from './dto/update-knowledge-base.dto.js'
import { KnowledgeBaseService } from './knowledge-base.service.js'

/** 受保护路由的请求对象：JwtAuthGuard 校验通过后挂上当前用户 */
type AuthenticatedRequest = {
    user: AuthUser
}

/** 知识库接口：整类走登录态守卫，路径参数用 ParseIntPipe 保证是数字 */
@Controller('knowledge-bases')
@UseGuards(JwtAuthGuard)
export class KnowledgeBaseController {
    constructor(@Inject(KnowledgeBaseService) private readonly knowledgeBaseService: KnowledgeBaseService) {}

    /** 列表：只返回当前用户的知识库 */
    @Get()
    async list(@Request() request: AuthenticatedRequest): Promise<KnowledgeBaseListResponse> {
        return { data: await this.knowledgeBaseService.list(request.user.id), success: true }
    }

    /** 详情：id 必须属于当前用户 */
    @Get(':id')
    async find(@Request() request: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number): Promise<KnowledgeBaseResponse> {
        return { data: await this.knowledgeBaseService.find(request.user.id, id), success: true }
    }

    /** 新建：归属人取自 token，不接受前端传入 */
    @Post()
    async create(@Request() request: AuthenticatedRequest, @Body() body: CreateKnowledgeBaseDto): Promise<KnowledgeBaseResponse> {
        return { data: await this.knowledgeBaseService.create(request.user.id, body), success: true }
    }

    /** 局部更新：只覆盖传了的字段 */
    @Patch(':id')
    async update(
        @Request() request: AuthenticatedRequest,
        @Param('id', ParseIntPipe) id: number,
        @Body() body: UpdateKnowledgeBaseDto
    ): Promise<KnowledgeBaseResponse> {
        return { data: await this.knowledgeBaseService.update(request.user.id, id, body), success: true }
    }

    /** 删除：级联带走其下文档与切片 */
    @Delete(':id')
    async delete(@Request() request: AuthenticatedRequest, @Param('id', ParseIntPipe) id: number): Promise<DeleteKnowledgeBaseResponse> {
        return { data: await this.knowledgeBaseService.delete(request.user.id, id), success: true }
    }
}
