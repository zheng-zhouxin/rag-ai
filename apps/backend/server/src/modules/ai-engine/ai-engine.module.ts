import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { ChatEngine, DocumentProcessor, EmbeddingEngine, ImageUnderstandingEngine } from '@zzx-rag-ai/ai-engine'

/**
 * AI 能力模块：把 ai-engine 包里需要配置的引擎做成可注入的 provider。
 * 引擎构造依赖环境变量，因此统一用 useFactory 而不是直接用类本身。
 */
@Module({
    providers: [
        {
            provide: ImageUnderstandingEngine,
            inject: [ConfigService],
            // 图片理解引擎：密钥可选，未配置时引擎在首次调用时才报错
            useFactory: (config: ConfigService) => {
                const apiKey = config.get<string>('OPENAI_API_KEY')
                return new ImageUnderstandingEngine({
                    ...(apiKey ? { apiKey } : {}), // 仅在存在密钥时传参，避免把空串当有效值
                    baseUrl: config.get<string>('OPENAI_BASE_URL', 'https://ark.cn-beijing.volces.com/api/v3'),
                    // 优先用视觉专用模型，未配置则复用对话模型
                    model: config.get<string>('RAG_VISION_MODEL', config.get<string>('RAG_CHAT_MODEL', 'doubao-seed-2.1-turbo')),
                    timeoutMs: Number(config.get('RAG_VISION_TIMEOUT_MS', 60_000)),
                })
            },
        },
        {
            provide: DocumentProcessor,
            inject: [ImageUnderstandingEngine],
            // 文档处理器注入图片理解引擎，用于处理图片格式的文档
            useFactory: (imageUnderstandingEngine: ImageUnderstandingEngine) => new DocumentProcessor(imageUnderstandingEngine),
        },
        {
            provide: EmbeddingEngine,
            inject: [ConfigService],
            // 向量化引擎：模型可独立配置，便于后续换 embedding 模型而不影响对话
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
            // 对话引擎：知识库问答时基于召回结果生成回答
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
    exports: [ChatEngine, DocumentProcessor, EmbeddingEngine], // 图片引擎由处理器内部使用，无需导出
})
export class AiEngineModule {}
