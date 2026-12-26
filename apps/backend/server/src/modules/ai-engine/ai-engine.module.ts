import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { ChatEngine, DocumentProcessor, EmbeddingEngine, ImageUnderstandingEngine } from '@zzx-rag-ai/ai-engine'

@Module({
    providers: [
        {
            provide: ImageUnderstandingEngine,
            inject: [ConfigService],
            useFactory: (config: ConfigService) => {
                const apiKey = config.get<string>('OPENAI_API_KEY')
                return new ImageUnderstandingEngine({
                    ...(apiKey ? { apiKey } : {}),
                    baseUrl: config.get<string>('OPENAI_BASE_URL', 'https://ark.cn-beijing.volces.com/api/v3'),
                    model: config.get<string>('RAG_VISION_MODEL', config.get<string>('RAG_CHAT_MODEL', 'doubao-seed-2.1-turbo')),
                    timeoutMs: Number(config.get('RAG_VISION_TIMEOUT_MS', 60_000)),
                })
            },
        },
        {
            provide: DocumentProcessor,
            inject: [ImageUnderstandingEngine],
            useFactory: (imageUnderstandingEngine: ImageUnderstandingEngine) => new DocumentProcessor(imageUnderstandingEngine),
        },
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
        {
            provide: ChatEngine,
            inject: [ConfigService],
            useFactory: (config: ConfigService) => {
                const apiKey = config.get<string>('OPENAI_API_KEY')
                return new ChatEngine({
                    ...(apiKey ? { apiKey } : {}),
                    baseUrl: config.get<string>('OPENAI_BASE_URL', 'https://ark.cn-beijing.volces.com/api/v3'),
                    model: config.get<string>('RAG_CHAT_MODEL', 'doubao-seed-2.1-turbo'),
                    timeoutMs: Number(config.get('RAG_CHAT_TIMEOUT_MS', 60_000)),
                })
            },
        },
    ],
    exports: [ChatEngine, DocumentProcessor, EmbeddingEngine],
})
export class AiEngineModule {}
