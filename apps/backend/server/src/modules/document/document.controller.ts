import 'multer'

import {
    Body,
    Controller,
    Delete,
    Get,
    Inject,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Request,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import type { AuthUser, ChunkResponse, DeleteChunkResponse, DeleteDocumentResponse } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { DocumentService } from './document.service.js'
import { UpdateChunkEnabledDto } from './dto/update-chunk-enabled.dto.js'
import { UploadDocumentDto } from './dto/upload-document.dto.js'

/** 受保护路由的请求对象：JwtAuthGuard 校验通过后挂上当前用户 */
type AuthenticatedRequest = { user: AuthUser }

/** 文档与切片接口：路由统一挂在知识库下，天然带上归属上下文 */
@Controller('knowledge-bases/:knowledgeBaseId')
@UseGuards(JwtAuthGuard)
export class DocumentController {
    constructor(@Inject(DocumentService) private readonly documentService: DocumentService) {}

    /** 文档列表 */
    @Get('documents')
    listDocuments(@Request() request: AuthenticatedRequest, @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number) {
        return this.documentService.listDocuments(request.user, knowledgeBaseId)
    }

    /** 上传文档：单个文件字段 file，限制 50MB，其余切片参数走表单字段 */
    @Post('documents')
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
    uploadDocument(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @UploadedFile() file: Express.Multer.File | undefined,
        @Body() options: UploadDocumentDto
    ) {
        return this.documentService.uploadDocument(request.user, knowledgeBaseId, file, options)
    }

    /** 触发切分：把上传的文件解析成切片，不涉及向量化 */
    @Post('documents/:documentId/process')
    processDocument(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('documentId', ParseIntPipe) documentId: number
    ) {
        return this.documentService.processDocument(request.user, knowledgeBaseId, documentId)
    }

    /** 触发向量化：对已有切片求向量，成功后文档可被检索 */
    @Post('documents/:documentId/vectorize')
    vectorizeDocument(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('documentId', ParseIntPipe) documentId: number
    ) {
        return this.documentService.vectorizeDocument(request.user, knowledgeBaseId, documentId)
    }

    /** 删除文档，级联删除其切片 */
    @Delete('documents/:documentId')
    async deleteDocument(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('documentId', ParseIntPipe) documentId: number
    ): Promise<DeleteDocumentResponse> {
        return { data: await this.documentService.deleteDocument(request.user, knowledgeBaseId, documentId), success: true }
    }

    /** 切片列表，按文档内序号排列 */
    @Get('chunks')
    listChunks(@Request() request: AuthenticatedRequest, @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number) {
        return this.documentService.listChunks(request.user, knowledgeBaseId)
    }

    /** 启用/停用切片，停用后不参与检索 */
    @Patch('chunks/:chunkId/enabled')
    async updateChunkEnabled(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('chunkId', ParseIntPipe) chunkId: number,
        @Body() body: UpdateChunkEnabledDto
    ): Promise<ChunkResponse> {
        return { data: await this.documentService.updateChunkEnabled(request.user, knowledgeBaseId, chunkId, body.enabled), success: true }
    }

    /** 删除单条切片 */
    @Delete('chunks/:chunkId')
    async deleteChunk(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('chunkId', ParseIntPipe) chunkId: number
    ): Promise<DeleteChunkResponse> {
        return { data: await this.documentService.deleteChunk(request.user, knowledgeBaseId, chunkId), success: true }
    }
}
