import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { DocumentProcessor } from '@zzx-rag-ai/ai-engine'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { DocumentEntity } from '../../entities/document.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { KnowledgeBaseModule } from '../knowledge-base/knowledge-base.module.js'
import { DocumentController } from './document.controller.js'
import { DocumentService } from './document.service.js'

@Module({
    imports: [TypeOrmModule.forFeature([DocumentEntity, ChunkEntity, KnowledgeBaseEntity]), KnowledgeBaseModule],
    controllers: [DocumentController],
    providers: [DocumentService, DocumentProcessor],
})
export class DocumentModule {}
