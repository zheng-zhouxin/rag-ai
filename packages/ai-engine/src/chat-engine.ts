import type { BaseMessageLike } from '@langchain/core/messages'
import { ChatOpenAI } from '@langchain/openai'
import type { RetrievalResult } from '@zzx-rag-ai/contracts'

import { AiEngineError } from './errors.js'

export type ChatEngineOptions = {
    apiKey?: string
    baseUrl?: string
    model?: string
    timeoutMs?: number
}

export type ChatEngineStreamEvent =
    | { type: 'reasoning'; content: string }
    | { type: 'answer'; content: string }
    | { type: 'usage'; inputTokens: number; outputTokens: number }

const systemPrompt = `你是妙码知识库的问答助手。
只能依据提供的知识库资料回答，不得补充资料中不存在的事实。
如果资料不足以回答，明确说明“根据当前知识库资料无法确定”。
回答应简洁、准确，不要在回答中添加 [资料1]、[资料2] 之类的方括号引用标记，引用资料会在界面中单独展示。`

const stripTrailingSourceCitation = (text: string) => text.replace(/\s*\[(?:资料\s*\d+(?:\s*[,，]\s*资料\s*\d+)*)\]\s*$/u, '')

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

export class ChatEngine {
    private client?: ChatOpenAI

    constructor(private readonly options: ChatEngineOptions) {}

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

    async *streamAnswer(question: string, sources: RetrievalResult[]): AsyncGenerator<ChatEngineStreamEvent> {
        try {
            const stream = await this.getClient().stream(this.createMessages(question, sources))
            let hasAnswer = false

            for await (const chunk of stream) {
                const reasoning = chunk.additional_kwargs.reasoning_content
                if (typeof reasoning === 'string' && reasoning) {
                    yield { type: 'reasoning', content: reasoning }
                }

                const content = stripTrailingSourceCitation(getMessageText(chunk.content))
                if (content) {
                    hasAnswer = true
                    yield { type: 'answer', content }
                }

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

    private createMessages(question: string, sources: RetrievalResult[]): BaseMessageLike[] {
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
            temperature: 0,
            maxRetries: 0,
            streamUsage: true,
            timeout: this.options.timeoutMs ?? 60_000,
            modelKwargs: {
                thinking: { type: 'enabled' },
            },
            configuration: {
                baseURL: this.options.baseUrl ?? 'https://ark.cn-beijing.volces.com/api/v3',
            },
        })
        return this.client
    }
}
