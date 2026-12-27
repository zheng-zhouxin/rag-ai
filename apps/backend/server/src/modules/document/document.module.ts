import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { DocumentEntity } from '../../entities/document.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { AiEngineModule } from '../ai-engine/ai-engine.module.js'
import { KnowledgeBaseModule } from '../knowledge-base/knowledge-base.module.js'
import { DocumentController } from './document.controller.js'
import { DocumentService } from './document.service.js'

/** 文档模块：上传、切分、向量化与切片管理 */
@Module({
    imports: [
        // 三个仓储：文档、切片，以及同步统计计数时直接更新的知识库
        TypeOrmModule.forFeature([DocumentEntity, ChunkEntity, KnowledgeBaseEntity]),
        AiEngineModule, // 提供 DocumentProcessor 与 EmbeddingEngine
        KnowledgeBaseModule, // 提供归属校验能力
    ],
    controllers: [DocumentController],
    providers: [DocumentService],
})
export class DocumentModule {}
