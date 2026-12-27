import type { BaseMessageLike } from '@langchain/core/messages'
import { ChatOpenAI } from '@langchain/openai'
import type { RetrievalResult } from '@zzx-rag-ai/contracts'

import { AiEngineError } from './errors.js'

/** 对话引擎配置，未传的项使用默认的火山方舟（豆包）配置 */
export type ChatEngineOptions = {
    apiKey?: string // 服务密钥，缺失时调用会直接报错
    baseUrl?: string // 接口地址，默认火山方舟 v3
    model?: string // 模型名，默认豆包对话模型
    timeoutMs?: number // 单次请求超时，默认 60 秒
}

/** 流式问答事件：推理过程、回答正文、token 用量 */
export type ChatEngineStreamEvent =
    | { type: 'reasoning'; content: string } // 推理/思考增量
    | { type: 'answer'; content: string } // 回答正文增量
    | { type: 'usage'; inputTokens: number; outputTokens: number } // token 用量统计

// 系统提示：限定只依据知识库资料作答，并禁止在正文里输出方括号引用标记
const systemPrompt = `你是知识库的问答助手。
只能依据提供的知识库资料回答，不得补充资料中不存在的事实。
如果资料不足以回答，明确说明“根据当前知识库资料无法确定”。
回答应简洁、准确，不要在回答中添加 [资料1]、[资料2] 之类的方括号引用标记，引用资料会在界面中单独展示。`

// 去掉模型偶尔补在结尾的「[资料1]」引用标记，引用由前端单独展示
const stripTrailingSourceCitation = (text: string) => text.replace(/\s*\[(?:资料\s*\d+(?:\s*[,，]\s*资料\s*\d+)*)\]\s*$/u, '')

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

/** 问答引擎：把检索到的资料拼进提示词，调用对话模型生成回答 */
export class ChatEngine {
    private client?: ChatOpenAI // 模型客户端懒加载缓存

    constructor(private readonly options: ChatEngineOptions) {}

    /** 非流式问答：一次性返回完整回答文本 */
    async answer(question: string, sources: RetrievalResult[]): Promise<string> {
        try {
            const response = await this.getClient().invoke(this.createMessages(question, sources))
            const answer = stripTrailingSourceCitation(getMessageText(response.content))
            if (!answer) {
                throw new AiEngineError('知识问答模型返回了空结果')
            }
            return answer
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('知识问答模型请求失败', { cause: error })
        }
    }

    /**
     * 流式问答：边生成边产出事件，供 SSE 直接转发。
     * 依次可能产出 reasoning（思考）、answer（正文）、usage（token 用量）。
     */
    async *streamAnswer(question: string, sources: RetrievalResult[]): AsyncGenerator<ChatEngineStreamEvent> {
        try {
            const stream = await this.getClient().stream(this.createMessages(question, sources))
            let hasAnswer = false

            for await (const chunk of stream) {
                // 豆包把思考过程放在 additional_kwargs.reasoning_content 里
                const reasoning = chunk.additional_kwargs.reasoning_content
                if (typeof reasoning === 'string' && reasoning) {
                    yield { type: 'reasoning', content: reasoning }
                }

                const content = stripTrailingSourceCitation(getMessageText(chunk.content))
                if (content) {
                    hasAnswer = true
                    yield { type: 'answer', content }
                }

                // 通常只有最后一个 chunk 带 usage_metadata，用于统计 token
                const usage = chunk.usage_metadata as { input_tokens: number; output_tokens: number } | undefined
                if (usage) {
                    yield {
                        type: 'usage',
                        inputTokens: usage.input_tokens,
                        outputTokens: usage.output_tokens,
                    }
                }
            }

            if (!hasAnswer) {
                throw new AiEngineError('知识问答模型返回了空结果')
            }
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('知识问答模型请求失败', { cause: error })
        }
    }

    /** 拼装提示词：系统约束 + 编号后的资料清单 + 用户问题 */
    private createMessages(question: string, sources: RetrievalResult[]): BaseMessageLike[] {
        // 把检索结果拼成带编号的资料清单，供模型按编号引用
        const context = sources.length
            ? sources
                  .map(
                      (source, index) =>
                          `[资料${index + 1}]\n知识库：${source.knowledgeBaseName}\n文档：${source.sourceName}\n内容：${source.content}`
                  )
                  .join('\n\n')
            : '没有检索到可用的知识库资料。'

        return [
            ['system', systemPrompt],
            ['human', `问题：${question}\n\n知识库资料：\n${context}`],
        ]
    }

    /** 懒加载并复用对话模型客户端，首次调用时才校验密钥 */
    private getClient() {
        if (this.client) {
            return this.client
        }
        if (!this.options.apiKey) {
            throw new AiEngineError('未配置 OPENAI_API_KEY，无法完成知识问答')
        }

        this.client = new ChatOpenAI({
            model: this.options.model ?? 'doubao-seed-2.1-turbo',
            apiKey: this.options.apiKey,
            temperature: 0, // 问答场景固定 0，保证输出稳定可复现
            maxRetries: 0, // 不自动重试，由上层控制
            streamUsage: true, // 让流式响应带上 token 用量
            timeout: this.options.timeoutMs ?? 60_000,
            modelKwargs: {
                thinking: { type: 'enabled' }, // 开启思考模式，先推理再作答
            },
            configuration: {
                baseURL: this.options.baseUrl ?? 'https://ark.cn-beijing.volces.com/api/v3',
            },
        })
        return this.client
    }
}
