import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { AiEngineModule } from '../ai-engine/ai-engine.module.js'
import { RetrievalController } from './retrieval.controller.js'
import { RetrievalService } from './retrieval.service.js'

/** 检索模块：导出服务供问答与服务调用复用同一条召回链路 */
@Module({
    imports: [TypeOrmModule.forFeature([ChunkEntity, KnowledgeBaseEntity]), AiEngineModule],
    controllers: [RetrievalController],
    providers: [RetrievalService],
    exports: [RetrievalService], // 问答与对外服务都基于它做召回
})
export class RetrievalModule {}
