import { OpenAIEmbeddings } from '@langchain/openai'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EmbeddingEngine } from '../src/index.js'

describe('EmbeddingEngine', () => {
    afterEach(() => {
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    it('没有 API Key 时拒绝向量化', async () => {
        const engine = new EmbeddingEngine({})

        await expect(engine.embedChunks([{ content: 'text', metadata: {} }])).rejects.toThrow('未配置 OPENAI_API_KEY')
    })

    it('使用 doubao-embedding-vision 配置向量化文本', async () => {
        const embedQuery = vi
            .spyOn(OpenAIEmbeddings.prototype, 'embedQuery')
            .mockImplementation(async text => (text === 'first' ? [0.1, 0.2] : [0.3, 0.4]))
        const engine = new EmbeddingEngine({
            apiKey: 'test-key',
            baseUrl: 'https://ark.example.com/api/v3',
            model: 'doubao-embedding-vision',
        })

        await expect(
            engine.embedChunks([
                { content: 'first', metadata: {} },
                { content: 'second', metadata: {} },
            ])
        ).resolves.toEqual([
            [0.1, 0.2],
            [0.3, 0.4],
        ])
        expect(embedQuery).toHaveBeenCalledWith('first')
        expect(embedQuery).toHaveBeenCalledWith('second')
        const client = (engine as unknown as { textClient?: OpenAIEmbeddings }).textClient
        expect(client).toMatchObject({ model: 'doubao-embedding-vision' })
    })

    it('使用同一嵌入模型向量化检索查询', async () => {
        const embedQuery = vi.spyOn(OpenAIEmbeddings.prototype, 'embedQuery').mockResolvedValue([0.3, 0.4])
        const engine = new EmbeddingEngine({ apiKey: 'test-key' })

        await expect(engine.embedQuery('课程成绩')).resolves.toEqual([0.3, 0.4])
        expect(embedQuery).toHaveBeenCalledWith('课程成绩')
    })

    it('通过多模态嵌入接口处理图片', async () => {
        const fetchMock = vi.fn<typeof fetch>(
            async () =>
                new Response(JSON.stringify({ data: [{ embedding: [0.3, 0.4] }] }), {
                    status: 200,
                    headers: { 'Content-Type': 'application/json' },
                })
        )
        vi.stubGlobal('fetch', fetchMock)
        const engine = new EmbeddingEngine({
            apiKey: 'test-key',
            baseUrl: 'https://ark.example.com/api/v3',
            model: 'doubao-embedding-vision',
        })

        await expect(
            engine.embedChunks([{ content: '[图片文档]', image: Buffer.from('image'), mimeType: 'image/png', metadata: {} }])
        ).resolves.toEqual([[0.3, 0.4]])
        expect(fetchMock).toHaveBeenCalledWith(
            'https://ark.example.com/api/v3/embeddings/multimodal',
            expect.objectContaining({ method: 'POST' })
        )
    })
})
