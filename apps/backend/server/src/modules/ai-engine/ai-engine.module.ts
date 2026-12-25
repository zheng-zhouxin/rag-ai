import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { DocumentProcessor, EmbeddingEngine } from '@zzx-rag-ai/ai-engine'

@Module({
    providers: [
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
    exports: [DocumentProcessor, EmbeddingEngine],
})
export class AiEngineModule {}
