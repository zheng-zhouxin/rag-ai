import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { DocumentProcessor } from '../src/index.js'

const processor = new DocumentProcessor()

describe('DocumentProcessor', () => {
    let storageRoot: string

    beforeEach(async () => {
        storageRoot = await mkdtemp(path.join(os.tmpdir(), 'zzx-ai-engine-'))
    })

    afterEach(async () => {
        await rm(storageRoot, { recursive: true, force: true })
    })

    const createFile = async (fileName: string, content: string | Buffer) => {
        const filePath = path.join(storageRoot, fileName)
        await writeFile(filePath, content)
        return filePath
    }

    it('通过 LangChain 文本加载器按标题切分 Markdown', async () => {
        const filePath = await createFile('课程资料.md', '# 第一章\n第一章内容很长\n\n## 第二节\n第二节内容很长')
        const chunks = await processor.createChunks(filePath, '课程资料.md', 'text/markdown', {
            strategy: 'heading',
            chunkSize: 20,
            chunkOverlap: 0,
        })

        expect(chunks.length).toBeGreaterThanOrEqual(2)
        expect(chunks[0]?.metadata).toMatchObject({ loader: 'text', strategy: 'heading', sectionNo: 1 })
    })

    it('按长度切分并应用重叠范围', async () => {
        const filePath = await createFile('notes.txt', 'abcdefghijklmnopqrstuvwxyz'.repeat(5))
        const chunks = await processor.createChunks(filePath, 'notes.txt', 'text/plain', {
            strategy: 'length',
            chunkSize: 40,
            chunkOverlap: 10,
        })

        expect(chunks.length).toBeGreaterThan(2)
        expect(chunks[0]?.content.slice(-10)).toBe(chunks[1]?.content.slice(0, 10))
        expect(chunks.every(chunk => chunk.content.length <= 40)).toBe(true)
    })

    it('按分页符切分并记录页码', async () => {
        const filePath = await createFile('pages.txt', '第一页内容\f第二页内容')
        const chunks = await processor.createChunks(filePath, 'pages.txt', 'text/plain', {
            strategy: 'page',
            chunkSize: 100,
            chunkOverlap: 0,
        })

        expect(chunks).toHaveLength(2)
        expect(chunks.map(chunk => chunk.metadata.pageNo)).toEqual([1, 2])
    })

    it('通过 LangChain CSV 加载器读取每一行', async () => {
        const filePath = await createFile('students.csv', 'name,score\n张三,100\ndemo,90')
        const chunks = await processor.createChunks(filePath, 'students.csv', 'text/csv', {
            strategy: 'intelligent',
            chunkSize: 100,
            chunkOverlap: 0,
        })

        expect(chunks).toHaveLength(2)
        expect(chunks[0]).toMatchObject({ content: 'name: 张三\nscore: 100', metadata: { loader: 'csv' } })
    })

    it('图片文档保留原始二进制供后续多模态嵌入', async () => {
        const image = Buffer.from('image-bytes')
        const filePath = await createFile('diagram.png', image)
        const chunks = await processor.createChunks(filePath, 'diagram.png', 'image/png', {
            strategy: 'intelligent',
            chunkSize: 1000,
            chunkOverlap: 100,
        })

        expect(chunks).toHaveLength(1)
        expect(chunks[0]).toMatchObject({ content: '[图片文档] diagram.png', image, mimeType: 'image/png' })
    })
})
