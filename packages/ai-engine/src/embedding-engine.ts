import { OpenAIEmbeddings } from '@langchain/openai'

import type { DocumentChunkDraft } from './document-processor.js'
import { AiEngineError } from './errors.js'

export type EmbeddingEngineOptions = {
    apiKey?: string
    baseUrl?: string
    model?: string
    timeoutMs?: number
}

type EmbeddingResponse = {
    data?: { embedding?: number[] } | Array<{ embedding?: number[] }>
}

export class EmbeddingEngine {
    private textClient?: OpenAIEmbeddings

    constructor(private readonly options: EmbeddingEngineOptions) {}

    async embedChunks(chunks: DocumentChunkDraft[]): Promise<number[][]> {
        try {
            const vectors: Array<number[] | undefined> = Array.from({ length: chunks.length })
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

            for (const [index, chunk] of chunks.entries()) {
                if (chunk.image) {
                    vectors[index] = await this.embedImage(chunk.image, chunk.mimeType ?? 'image/png')
                }
            }

            if (vectors.some(vector => !vector?.length || vector.some(value => !Number.isFinite(value)))) {
                throw new AiEngineError('文档向量化服务返回了无效结果')
            }
            return vectors as number[][]
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('文档向量化服务请求失败', { cause: error })
        }
    }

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
            maxRetries: 0,
            onFailedAttempt: () => undefined,
            timeout: this.options.timeoutMs ?? 30_000,
            configuration: {
                baseURL: this.options.baseUrl ?? 'https://ark.cn-beijing.volces.com/api/v3',
            },
        })
        return this.textClient
    }

    private async embedImage(buffer: Buffer, mimeType: string) {
        if (!this.options.apiKey) {
            throw new AiEngineError('未配置 OPENAI_API_KEY，无法完成图片向量化')
        }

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
                        image_url: { url: `data:${mimeType};base64,${buffer.toString('base64')}` },
                    },
                ],
            }),
        })

        const payload = (await response.json().catch(() => null)) as EmbeddingResponse | null
        if (!response.ok) {
            throw new AiEngineError('图片向量化服务请求失败')
        }

        const item = Array.isArray(payload?.data) ? payload.data[0] : payload?.data
        if (!item?.embedding?.length) {
            throw new AiEngineError('图片向量化服务返回了无效结果')
        }
        return item.embedding
    }
}
