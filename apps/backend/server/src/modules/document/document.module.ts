import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { DocumentEntity } from '../../entities/document.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { AiEngineModule } from '../ai-engine/ai-engine.module.js'
import { KnowledgeBaseModule } from '../knowledge-base/knowledge-base.module.js'
import { DocumentController } from './document.controller.js'
import { DocumentService } from './document.service.js'

@Module({
    imports: [TypeOrmModule.forFeature([DocumentEntity, ChunkEntity, KnowledgeBaseEntity]), AiEngineModule, KnowledgeBaseModule],
    controllers: [DocumentController],
    providers: [DocumentService],
})
export class DocumentModule {}
