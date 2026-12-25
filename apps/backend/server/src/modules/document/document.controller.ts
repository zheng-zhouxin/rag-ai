import 'multer'

import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post, Request, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import type { AuthUser } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard } from '../auth/auth.guards.js'
import { DocumentService } from './document.service.js'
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

    @Get('chunks')
    listChunks(@Request() request: AuthenticatedRequest, @Param('knowledgeBaseId', ParseIntPipe) knowledgeBaseId: number) {
        return this.documentService.listChunks(request.user, knowledgeBaseId)
    }
}
