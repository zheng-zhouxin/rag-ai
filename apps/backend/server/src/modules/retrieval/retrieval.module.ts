import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { AiEngineModule } from '../ai-engine/ai-engine.module.js'
import { RetrievalController } from './retrieval.controller.js'
import { RetrievalService } from './retrieval.service.js'

@Module({
    imports: [TypeOrmModule.forFeature([ChunkEntity, KnowledgeBaseEntity]), AiEngineModule],
    controllers: [RetrievalController],
    providers: [RetrievalService],
    exports: [RetrievalService],
})
export class RetrievalModule {}
