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

type AuthenticatedRequest = { user: AuthUser }

@Controller('knowledge-bases/:knowledgeBaseId')
@UseGuards(JwtAuthGuard)
export class DocumentController {
    constructor(@Inject(DocumentService) private readonly documentService: DocumentService) {}

    @Get('documents')
    listDocuments(@Request() request: AuthenticatedRequest, @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number) {
        return this.documentService.listDocuments(request.user, knowledgeBaseId)
    }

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

    @Post('documents/:documentId/process')
    processDocument(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('documentId', ParseIntPipe) documentId: number
    ) {
        return this.documentService.processDocument(request.user, knowledgeBaseId, documentId)
    }

    @Post('documents/:documentId/vectorize')
    vectorizeDocument(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('documentId', ParseIntPipe) documentId: number
    ) {
        return this.documentService.vectorizeDocument(request.user, knowledgeBaseId, documentId)
    }

    @Delete('documents/:documentId')
    async deleteDocument(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('documentId', ParseIntPipe) documentId: number
    ): Promise<DeleteDocumentResponse> {
        return { data: await this.documentService.deleteDocument(request.user, knowledgeBaseId, documentId), success: true }
    }

    @Get('chunks')
    listChunks(@Request() request: AuthenticatedRequest, @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number) {
        return this.documentService.listChunks(request.user, knowledgeBaseId)
    }

    @Patch('chunks/:chunkId/enabled')
    async updateChunkEnabled(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('chunkId', ParseIntPipe) chunkId: number,
        @Body() body: UpdateChunkEnabledDto
    ): Promise<ChunkResponse> {
        return { data: await this.documentService.updateChunkEnabled(request.user, knowledgeBaseId, chunkId, body.enabled), success: true }
    }

    @Delete('chunks/:chunkId')
    async deleteChunk(
        @Request() request: AuthenticatedRequest,
        @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number,
        @Param('chunkId', ParseIntPipe) chunkId: number
    ): Promise<DeleteChunkResponse> {
        return { data: await this.documentService.deleteChunk(request.user, knowledgeBaseId, chunkId), success: true }
    }
}
