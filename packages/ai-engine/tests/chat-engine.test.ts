import { AIMessageChunk } from '@langchain/core/messages'
import { ChatOpenAI } from '@langchain/openai'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ChatEngine } from '../src/index.js'

const source = {
    chunkId: 11,
    knowledgeBaseId: 1,
    knowledgeBaseName: '学员知识库',
    documentId: 2,
    sourceName: '学员表.xlsx',
    content: '姓名：张三，成绩：100',
    score: 0.99,
    metadata: {},
}

describe('ChatEngine', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('没有 API Key 时拒绝知识问答', async () => {
        const engine = new ChatEngine({})

        await expect(engine.answer('张三 的成绩是多少？', [source])).rejects.toThrow('未配置 OPENAI_API_KEY')
    })

    it('将检索结果拼接为上下文并调用豆包模型', async () => {
        const invoke = vi.spyOn(ChatOpenAI.prototype, 'invoke').mockResolvedValue(new AIMessageChunk('张三 的成绩是 100 分。[资料1]'))
        const engine = new ChatEngine({
            apiKey: 'test-key',
            baseUrl: 'https://ark.example.com/api/v3',
            model: 'doubao-seed-2.1-turbo',
        })

        await expect(engine.answer('张三 的成绩是多少？', [source])).resolves.toBe('张三 的成绩是 100 分。')
        const messages = JSON.stringify(invoke.mock.calls[0]?.[0])
        expect(messages).toContain('问题：张三 的成绩是多少？')
        expect(messages).toContain('[资料1]')
        expect(messages).toContain('姓名：张三，成绩：100')
        const client = (engine as unknown as { client?: ChatOpenAI }).client
        expect(client).toMatchObject({
            model: 'doubao-seed-2.1-turbo',
            modelKwargs: { thinking: { type: 'enabled' } },
            streamUsage: true,
            temperature: 0,
        })
    })

    it('没有命中资料时明确告知模型上下文为空', async () => {
        const invoke = vi.spyOn(ChatOpenAI.prototype, 'invoke').mockResolvedValue(new AIMessageChunk('根据当前知识库资料无法确定。'))
        const engine = new ChatEngine({ apiKey: 'test-key' })

        await expect(engine.answer('未知问题', [])).resolves.toBe('根据当前知识库资料无法确定。')
        expect(JSON.stringify(invoke.mock.calls[0]?.[0])).toContain('没有检索到可用的知识库资料')
    })

    it('流式返回模型推理原文、答案和 Token 用量', async () => {
        const chunks = [
            new AIMessageChunk({ content: '', additional_kwargs: { reasoning_content: '先查找学员成绩。' } }),
            new AIMessageChunk('张三 的成绩是 100 分。[资料1]'),
            new AIMessageChunk({
                content: '',
                usage_metadata: { input_tokens: 128, output_tokens: 32, total_tokens: 160 },
            }),
        ]
        const stream = {
            async *[Symbol.asyncIterator]() {
                yield* chunks
            },
        }
        vi.spyOn(ChatOpenAI.prototype, 'stream').mockResolvedValue(stream as never)
        const engine = new ChatEngine({ apiKey: 'test-key' })
        const events = []

        for await (const event of engine.streamAnswer('张三 的成绩是多少？', [source])) {
            events.push(event)
        }

        expect(events).toEqual([
            { type: 'reasoning', content: '先查找学员成绩。' },
            { type: 'answer', content: '张三 的成绩是 100 分。' },
            { type: 'usage', inputTokens: 128, outputTokens: 32 },
        ])
    })
})
