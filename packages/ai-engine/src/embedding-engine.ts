import { OpenAIEmbeddings } from '@langchain/openai'

import type { DocumentChunkDraft } from './document-processor.js'
import { AiEngineError } from './errors.js'

/** 向量化引擎配置，未传的项走默认的火山方舟（豆包）配置 */
export type EmbeddingEngineOptions = {
    apiKey?: string // 服务密钥，缺失时调用会直接报错
    baseUrl?: string // 接口地址，默认火山方舟 v3
    model?: string // 模型名，默认多模态 embedding 模型
    timeoutMs?: number // 单次请求超时，默认 30 秒
}

/** 多模态 embedding 接口的响应结构，data 可能是对象或数组 */
type EmbeddingResponse = {
    data?: { embedding?: number[] } | Array<{ embedding?: number[] }>
}

/**
 * 向量化引擎：把文本切片、图片切片分别转成向量。
 * 文本走 LangChain 的 OpenAIEmbeddings，图片走多模态 embeddings 接口。
 */
export class EmbeddingEngine {
    private textClient?: OpenAIEmbeddings // 文本客户端懒加载缓存，避免重复构造

    constructor(private readonly options: EmbeddingEngineOptions) {}

    /**
     * 批量向量化切片，返回与输入顺序一一对应的向量数组。
     * 文本切片并发请求，图片切片逐个走多模态接口。
     */
    async embedChunks(chunks: DocumentChunkDraft[]): Promise<number[][]> {
        try {
            // 先占位，保证结果顺序与输入切片一致
            const vectors: Array<number[] | undefined> = Array.from({ length: chunks.length })
            // 纯文本切片的索引，图片切片单独处理
            const textIndexes = chunks.flatMap((chunk, index) => (chunk.image ? [] : [index]))

            if (textIndexes.length > 0) {
                const textVectors = await Promise.all(
                    textIndexes.map(index => this.getTextClient().embedQuery(chunks[index]?.content ?? ''))
                )
                if (textVectors.length !== textIndexes.length) {
                    throw new AiEngineError('文档向量化服务返回的结果数量不正确')
                }
                textVectors.forEach((vector, index) => {
                    const chunkIndex = textIndexes[index]
                    if (chunkIndex !== undefined && vector.length > 0) {
                        vectors[chunkIndex] = vector
                    }
                })
            }

            // 图片切片逐个请求，避免一次性上传大量 base64 撑爆内存
            for (const [index, chunk] of chunks.entries()) {
                if (chunk.image) {
                    vectors[index] = await this.embedImage(chunk.image, chunk.mimeType ?? 'image/png')
                }
            }

            // 任一位置缺失向量或出现 NaN/Infinity 都视为整体失败
            if (vectors.some(vector => !vector?.length || vector.some(value => !Number.isFinite(value)))) {
                throw new AiEngineError('文档向量化服务返回了无效结果')
            }
            return vectors as number[][]
        } catch (error) {
            // 业务错误透传，网络/解析异常统一包装
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('文档向量化服务请求失败', { cause: error })
        }
    }

    /** 把用户查询转成向量，供检索时与切片向量比对 */
    async embedQuery(query: string): Promise<number[]> {
        try {
            const vector = await this.getTextClient().embedQuery(query)
            if (!vector.length || vector.some(value => !Number.isFinite(value))) {
                throw new AiEngineError('查询向量化服务返回了无效结果')
            }
            return vector
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('查询向量化服务请求失败', { cause: error })
        }
    }

    /** 懒加载并复用文本 embedding 客户端，首次调用时才校验密钥并构造 */
    private getTextClient() {
        if (this.textClient) {
            return this.textClient
        }

        if (!this.options.apiKey) {
            throw new AiEngineError('未配置 OPENAI_API_KEY，无法完成文档向量化')
        }

        this.textClient = new OpenAIEmbeddings({
            model: this.options.model ?? 'doubao-embedding-vision',
            apiKey: this.options.apiKey,
            maxRetries: 0, // 失败不自动重试，由上层控制重试节奏
            onFailedAttempt: () => undefined,
            timeout: this.options.timeoutMs ?? 30_000,
            configuration: {
                baseURL: this.options.baseUrl ?? 'https://ark.cn-beijing.volces.com/api/v3',
            },
        })
        return this.textClient
    }

    /** 调多模态 embedding 接口，把图片二进制转成与文本同空间的向量 */
    private async embedImage(buffer: Buffer, mimeType: string) {
        if (!this.options.apiKey) {
            throw new AiEngineError('未配置 OPENAI_API_KEY，无法完成图片向量化')
        }

        // 去掉末尾斜杠，避免拼出双斜杠路径
        const baseUrl = (this.options.baseUrl ?? 'https://ark.cn-beijing.volces.com/api/v3').replace(/\/$/, '')
        const response = await fetch(`${baseUrl}/embeddings/multimodal`, {
            method: 'POST',
            signal: AbortSignal.timeout(this.options.timeoutMs ?? 30_000),
            headers: {
                Authorization: `Bearer ${this.options.apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: this.options.model ?? 'doubao-embedding-vision',
                input: [
                    {
                        type: 'image_url',
                        // 图片以 data URL 形式内联提交，无需先上传对象存储
                        image_url: { url: `data:${mimeType};base64,${buffer.toString('base64')}` },
                    },
                ],
            }),
        })

        // 非 JSON 响应（如网关错误页）按 null 处理，交给后面的判空逻辑
        const payload = (await response.json().catch(() => null)) as EmbeddingResponse | null
        if (!response.ok) {
            throw new AiEngineError('图片向量化服务请求失败')
        }

        // 兼容 data 为对象或数组两种返回形态
        const item = Array.isArray(payload?.data) ? payload.data[0] : payload?.data
        if (!item?.embedding?.length) {
            throw new AiEngineError('图片向量化服务返回了无效结果')
        }
        return item.embedding
    }
}
