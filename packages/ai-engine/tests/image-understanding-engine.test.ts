import { AIMessageChunk } from '@langchain/core/messages'
import { ChatOpenAI } from '@langchain/openai'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ImageUnderstandingEngine } from '../src/index.js'

describe('ImageUnderstandingEngine', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it('没有 API Key 时拒绝图片内容理解', async () => {
        const engine = new ImageUnderstandingEngine({})

        await expect(engine.understand(Buffer.from('image'), 'image/png', 'diagram.png')).rejects.toThrow('未配置 OPENAI_API_KEY')
    })

    it('使用豆包多模态模型返回可切片文本', async () => {
        const invoke = vi.spyOn(ChatOpenAI.prototype, 'invoke').mockResolvedValue(new AIMessageChunk('# 课程成绩\n张三 的成绩是 100 分'))
        const engine = new ImageUnderstandingEngine({
            apiKey: 'test-key',
            baseUrl: 'https://ark.example.com/api/v3',
            model: 'doubao-seed-2.1-turbo',
        })

        await expect(engine.understand(Buffer.from('image'), 'image/png', '成绩.png')).resolves.toBe('# 课程成绩\n张三 的成绩是 100 分')

        const messages = JSON.stringify(invoke.mock.calls[0]?.[0])
        expect(messages).toContain('成绩.png')
        expect(messages).toContain('data:image/png;base64,aW1hZ2U=')
        const client = (engine as unknown as { client?: ChatOpenAI }).client
        expect(client).toMatchObject({ model: 'doubao-seed-2.1-turbo', temperature: 0 })
    })
})
