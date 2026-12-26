import { type ContentBlock, HumanMessage } from '@langchain/core/messages'
import { ChatOpenAI } from '@langchain/openai'

import { AiEngineError } from './errors.js'

export type ImageUnderstandingEngineOptions = {
    apiKey?: string
    baseUrl?: string
    model?: string
    timeoutMs?: number
}

const systemPrompt = `你是知识库的图片文档解析器。
请识别图片中的文字、表格和关键信息，并整理成适合知识库检索的纯文本或 Markdown。
保留原始语义和表格结构，不要添加图片中不存在的内容，不要输出解释、前言或结论。`

const getMessageText = (content: unknown) => {
    if (typeof content === 'string') {
        return content.trim()
    }
    if (!Array.isArray(content)) {
        return ''
    }
    return content
        .map(item => {
            if (!item || typeof item !== 'object' || !('text' in item)) {
                return ''
            }
            return typeof item.text === 'string' ? item.text : ''
        })
        .join('')
        .trim()
}

export class ImageUnderstandingEngine {
    private client?: ChatOpenAI

    constructor(private readonly options: ImageUnderstandingEngineOptions) {}

    async understand(buffer: Buffer, mimeType: string, fileName: string): Promise<string> {
        try {
            const response = await this.getClient().invoke([
                ['system', systemPrompt],
                new HumanMessage({
                    content: [
                        {
                            type: 'text',
                            text: `请解析图片文件“${fileName}”，直接返回可切片的文档内容。`,
                        },
                        {
                            type: 'image_url',
                            image_url: { url: `data:${mimeType};base64,${buffer.toString('base64')}` },
                        },
                    ] as ContentBlock[],
                }),
            ])
            const text = getMessageText(response.content)
            if (!text) {
                throw new AiEngineError('图片理解模型返回了空内容')
            }
            return text
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('图片理解服务请求失败', { cause: error })
        }
    }

    private getClient() {
        if (this.client) {
            return this.client
        }
        if (!this.options.apiKey) {
            throw new AiEngineError('未配置 OPENAI_API_KEY，无法完成图片内容理解')
        }

        this.client = new ChatOpenAI({
            model: this.options.model ?? 'doubao-seed-2.1-turbo',
            apiKey: this.options.apiKey,
            temperature: 0,
            maxRetries: 0,
            timeout: this.options.timeoutMs ?? 60_000,
            configuration: {
                baseURL: this.options.baseUrl ?? 'https://ark.cn-beijing.volces.com/api/v3',
            },
        })
        return this.client
    }
}
