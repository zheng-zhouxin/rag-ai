import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import xlsx from 'xlsx'

import { DocumentProcessor } from '../src/index.js'

// cspell:ignore openxmlformats officedocument spreadsheetml

const processor = new DocumentProcessor()
const excelMimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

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

    const createWorkbook = async (fileName: string, rows: unknown[][]) => {
        const workbook = xlsx.utils.book_new()
        xlsx.utils.book_append_sheet(workbook, xlsx.utils.aoa_to_sheet(rows), '学生成绩')
        return createFile(fileName, xlsx.write(workbook, { bookType: 'xlsx', type: 'buffer' }))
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

    it('智能切分会通过 LangChain CSV 加载器按行保留表头', async () => {
        const filePath = await createFile('students.csv', 'name,score\n张三,100\ndemo,90')
        const chunks = await processor.createChunks(filePath, 'students.csv', 'text/csv', {
            strategy: 'intelligent',
            chunkSize: 100,
            chunkOverlap: 0,
        })

        expect(chunks).toHaveLength(2)
        expect(chunks[0]).toMatchObject({
            content: 'name: 张三 | score: 100',
            metadata: { loader: 'csv', rowNumber: 2, sourceName: 'students.csv', strategy: 'intelligent' },
        })
        expect(chunks[1]?.metadata.rowNumber).toBe(3)
    })

    it('智能切分会将 Excel 每个数据行生成独立切片', async () => {
        const filePath = await createWorkbook('学生.xlsx', [[], ['姓名', '学号', '成绩'], ['张三', 1001, 98], ['李四', 1002, 95]])
        const chunks = await processor.createChunks(filePath, '学生.xlsx', excelMimeType, {
            strategy: 'intelligent',
            chunkSize: 100,
            chunkOverlap: 10,
        })

        expect(chunks).toHaveLength(2)
        expect(chunks[0]).toMatchObject({
            content: '姓名: 张三 | 学号: 1001 | 成绩: 98',
            metadata: {
                loader: 'excel',
                rowNumber: 3,
                sheetName: '学生成绩',
                sourceName: '学生.xlsx',
                strategy: 'intelligent',
            },
        })
        expect(chunks[1]?.metadata.rowNumber).toBe(4)
    })

    it('智能切分仅在 Excel 单行超长时进行行内切分', async () => {
        const filePath = await createWorkbook('descriptions.xlsx', [
            ['name', 'description'],
            ['long', 'A'.repeat(90)],
            ['short', '简短内容'],
        ])
        const chunks = await processor.createChunks(filePath, 'descriptions.xlsx', excelMimeType, {
            strategy: 'intelligent',
            chunkSize: 40,
            chunkOverlap: 5,
        })

        const longRowChunks = chunks.filter(chunk => chunk.metadata.rowNumber === 2)
        const shortRowChunks = chunks.filter(chunk => chunk.metadata.rowNumber === 3)
        expect(longRowChunks.length).toBeGreaterThan(1)
        expect(longRowChunks.every(chunk => chunk.content.length <= 40)).toBe(true)
        expect(shortRowChunks).toHaveLength(1)
        expect(shortRowChunks[0]?.content).toBe('name: short | description: 简短内容')
    })

    it('长度切分不会套用 Excel 按行的智能规则', async () => {
        const filePath = await createWorkbook('fixed-length.xlsx', [
            ['name', 'score'],
            ['张三', 100],
            ['demo', 90],
        ])
        const chunks = await processor.createChunks(filePath, 'fixed-length.xlsx', excelMimeType, {
            strategy: 'length',
            chunkSize: 100,
            chunkOverlap: 0,
        })

        expect(chunks).toHaveLength(1)
        expect(chunks[0]?.metadata).toMatchObject({ loader: 'excel', strategy: 'length' })
        expect(chunks[0]?.metadata).not.toHaveProperty('rowNumber')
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

    it('图片文档先经过多模态理解，再按当前策略生成文本切片', async () => {
        const image = Buffer.from('image-bytes')
        const filePath = await createFile('diagram.png', image)
        const understand = vi.fn().mockResolvedValue('# 课程成绩\n张三 的成绩是 100 分')
        const imageAwareProcessor = new DocumentProcessor({ understand })
        const chunks = await imageAwareProcessor.createChunks(filePath, 'diagram.png', 'image/png', {
            strategy: 'intelligent',
            chunkSize: 1000,
            chunkOverlap: 100,
        })

        expect(chunks).toHaveLength(1)
        expect(understand).toHaveBeenCalledWith(image, 'image/png', 'diagram.png')
        expect(chunks[0]).toMatchObject({
            content: '# 课程成绩\n张三 的成绩是 100 分',
            metadata: { contentType: 'text', loader: 'image', sourceName: 'diagram.png', strategy: 'intelligent', chunkNo: 0 },
        })
        expect(chunks[0]).not.toHaveProperty('image')
    })
})
