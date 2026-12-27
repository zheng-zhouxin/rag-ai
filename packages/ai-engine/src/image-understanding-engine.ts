import { type ContentBlock, HumanMessage } from '@langchain/core/messages'
import { ChatOpenAI } from '@langchain/openai'

import { AiEngineError } from './errors.js'

/** 图片理解引擎配置，未传的项使用默认的火山方舟（豆包）配置 */
export type ImageUnderstandingEngineOptions = {
    apiKey?: string // 服务密钥，缺失时调用会直接报错
    baseUrl?: string // 接口地址，默认火山方舟 v3
    model?: string // 视觉模型名，默认豆包多模态对话模型
    timeoutMs?: number // 单次请求超时，默认 60 秒
}

// 系统提示：只做 OCR 与结构整理，禁止补充图片里没有的内容
const systemPrompt = `你是知识库的图片文档解析器。
请识别图片中的文字、表格和关键信息，并整理成适合知识库检索的纯文本或 Markdown。
保留原始语义和表格结构，不要添加图片中不存在的内容，不要输出解释、前言或结论。`

// 把 LangChain 的消息内容（字符串或多模态内容块数组）统一拍平成纯文本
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

/** 图片理解引擎：把图片转成可切片的文本，供后续统一向量化 */
export class ImageUnderstandingEngine {
    private client?: ChatOpenAI // 视觉模型客户端懒加载缓存

    constructor(private readonly options: ImageUnderstandingEngineOptions) {}

    /**
     * 识别图片中的文字、表格与关键信息，返回整理后的文本。
     * @param buffer 图片二进制
     * @param mimeType 图片 MIME 类型，用于拼 data URL
     * @param fileName 原始文件名，会作为提示词的一部分
     */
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
                            // 图片以内嵌 data URL 提交，无需先做对象存储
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

    /** 懒加载并复用视觉模型客户端，首次调用时才校验密钥 */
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
            temperature: 0, // 解析任务要求确定性输出
            maxRetries: 0, // 不自动重试，由上层控制
            timeout: this.options.timeoutMs ?? 60_000,
            configuration: {
                baseURL: this.options.baseUrl ?? 'https://ark.cn-beijing.volces.com/api/v3',
            },
        })
        return this.client
    }
}
