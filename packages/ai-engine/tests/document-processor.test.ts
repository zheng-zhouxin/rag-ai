import { describe, expect, it } from 'vitest'

import { DocumentProcessor } from '../src/index.js'

const processor = new DocumentProcessor()

describe('DocumentProcessor', () => {
    it('按标题切分 Markdown 并保留章节元数据', async () => {
        const chunks = await processor.createChunks(
            Buffer.from('# 第一章\n第一章内容\n\n## 第二节\n第二节内容'),
            '课程资料.md',
            'text/markdown',
            { strategy: 'heading', chunkSize: 100, chunkOverlap: 10 }
        )

        expect(chunks).toHaveLength(2)
        expect(chunks[0]).toMatchObject({ content: '# 第一章\n第一章内容', metadata: { strategy: 'heading', sectionNo: 1 } })
        expect(chunks[1]?.metadata).toMatchObject({ sectionNo: 2 })
    })

    it('按长度切分并应用重叠范围', async () => {
        const chunks = await processor.createChunks(Buffer.from('abcdefghijklmnopqrstuvwxyz'.repeat(5)), 'notes.txt', 'text/plain', {
            strategy: 'length',
            chunkSize: 40,
            chunkOverlap: 10,
        })

        expect(chunks.length).toBeGreaterThan(2)
        expect(chunks[0]?.content.slice(-10)).toBe(chunks[1]?.content.slice(0, 10))
        expect(chunks.every(chunk => chunk.content.length <= 40)).toBe(true)
    })

    it('按分页符切分并记录页码', async () => {
        const chunks = await processor.createChunks(Buffer.from('第一页内容\f第二页内容'), 'pages.txt', 'text/plain', {
            strategy: 'page',
            chunkSize: 100,
            chunkOverlap: 0,
        })

        expect(chunks).toHaveLength(2)
        expect(chunks.map(chunk => chunk.metadata.pageNo)).toEqual([1, 2])
    })

    it('图片文档保留原始二进制供多模态嵌入', async () => {
        const image = Buffer.from('image-bytes')
        const chunks = await processor.createChunks(image, 'diagram.png', 'image/png', {
            strategy: 'intelligent',
            chunkSize: 1000,
            chunkOverlap: 100,
        })

        expect(chunks).toHaveLength(1)
        expect(chunks[0]).toMatchObject({ content: '[图片文档] diagram.png', image, mimeType: 'image/png' })
    })
})
