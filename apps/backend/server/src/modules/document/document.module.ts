import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { DocumentProcessor, EmbeddingEngine } from '@zzx-rag-ai/ai-engine'

import { ChunkEntity } from '../../entities/chunk.entity.js'
import { DocumentEntity } from '../../entities/document.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { KnowledgeBaseModule } from '../knowledge-base/knowledge-base.module.js'
import { DocumentController } from './document.controller.js'
import { DocumentService } from './document.service.js'

@Module({
    imports: [TypeOrmModule.forFeature([DocumentEntity, ChunkEntity, KnowledgeBaseEntity]), KnowledgeBaseModule],
    controllers: [DocumentController],
    providers: [
        DocumentService,
        DocumentProcessor,
        {
            provide: EmbeddingEngine,
            inject: [ConfigService],
            useFactory: (config: ConfigService) => {
                const apiKey = config.get<string>('OPENAI_API_KEY')
                return new EmbeddingEngine({
                    ...(apiKey ? { apiKey } : {}),
                    baseUrl: config.get<string>('OPENAI_BASE_URL', 'https://ark.cn-beijing.volces.com/api/v3'),
                    model: config.get<string>('RAG_EMBEDDING_MODEL', 'doubao-embedding-vision'),
                    timeoutMs: Number(config.get('RAG_EMBEDDING_TIMEOUT_MS', 30_000)),
                })
            },
        },
    ],
})
export class DocumentModule {}
