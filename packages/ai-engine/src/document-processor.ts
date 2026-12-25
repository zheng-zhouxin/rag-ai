import { isUtf8 } from 'node:buffer'
import path from 'node:path'

import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import mammoth from 'mammoth'
import { PDFParse } from 'pdf-parse'
import xlsx from 'xlsx'

import { AiEngineError } from './errors.js'

export type ChunkStrategy = 'intelligent' | 'length' | 'page' | 'heading'

export type DocumentChunkDraft = {
    content: string
    image?: Buffer
    mimeType?: string
    metadata: Record<string, unknown>
}

export type DocumentSplitOptions = {
    strategy: ChunkStrategy
    chunkSize: number
    chunkOverlap: number
}

const textExtensions = new Set(['.csv', '.md', '.markdown', '.txt'])
const imageExtensions = new Set(['.jpeg', '.jpg', '.png', '.webp'])
const supportedExtensions = new Set([
    '.csv',
    '.docx',
    '.jpeg',
    '.jpg',
    '.markdown',
    '.md',
    '.pdf',
    '.png',
    '.txt',
    '.webp',
    '.xls',
    '.xlsx',
])

const decodeText = (buffer: Buffer) => {
    const decoder = new TextDecoder(isUtf8(buffer) ? 'utf-8' : 'gb18030')
    return decoder
        .decode(buffer)
        .replace(/^\uFEFF/, '')
        .trim()
}

const splitByHeading = (content: string) =>
    content
        .split(/(?=^#{1,6}\s+)/m)
        .map(section => section.trim())
        .filter(Boolean)

export class DocumentProcessor {
    async createChunks(buffer: Buffer, fileName: string, mimeType: string, options: DocumentSplitOptions): Promise<DocumentChunkDraft[]> {
        const extension = path.extname(fileName).toLowerCase()
        if (!supportedExtensions.has(extension)) {
            throw new AiEngineError('暂不支持该文件格式，请上传 PDF、图片、Excel、Word 或 Markdown 文件')
        }

        if (imageExtensions.has(extension)) {
            return [
                {
                    content: `[图片文档] ${fileName}`,
                    image: buffer,
                    mimeType: mimeType || `image/${extension.slice(1)}`,
                    metadata: { contentType: 'image' },
                },
            ]
        }

        const text = await this.extractText(buffer, extension)
        if (!text) {
            throw new AiEngineError('文档没有可处理的文本内容')
        }

        const sections = options.strategy === 'heading' ? splitByHeading(text) : options.strategy === 'page' ? text.split('\f') : [text]
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: options.chunkSize,
            chunkOverlap: options.chunkOverlap,
            separators: options.strategy === 'length' ? [''] : ['\n\n', '\n', '。', '！', '？', '；', '，', ' ', ''],
        })
        const contentChunks = (
            await Promise.all(
                sections.map(async (section, sectionIndex) =>
                    (await splitter.splitText(section)).map(content => ({ content, sectionIndex }))
                )
            )
        ).flat()

        if (contentChunks.length === 0) {
            throw new AiEngineError('文档没有可处理的文本内容')
        }

        return contentChunks.map(({ content, sectionIndex }, index) => ({
            content: content.trim(),
            metadata: {
                contentType: 'text',
                strategy: options.strategy,
                chunkNo: index,
                ...(options.strategy === 'page' ? { pageNo: sectionIndex + 1 } : {}),
                ...(options.strategy === 'heading' ? { sectionNo: sectionIndex + 1 } : {}),
            },
        }))
    }

    private async extractText(buffer: Buffer, extension: string) {
        if (textExtensions.has(extension)) {
            return decodeText(buffer)
        }

        if (extension === '.xlsx' || extension === '.xls') {
            const workbook = xlsx.read(buffer, { type: 'buffer' })
            return workbook.SheetNames.map(sheetName => {
                const sheet = workbook.Sheets[sheetName]
                return sheet ? `## ${sheetName}\n${xlsx.utils.sheet_to_csv(sheet)}` : ''
            })
                .filter(Boolean)
                .join('\n\n')
                .trim()
        }

        if (extension === '.docx') {
            return (await mammoth.extractRawText({ buffer })).value.trim()
        }

        if (extension === '.pdf') {
            const parser = new PDFParse({ data: buffer })
            try {
                const result = await parser.getText()
                return result.pages
                    .map(page => page.text)
                    .join('\f')
                    .trim()
            } finally {
                await parser.destroy()
            }
        }

        return ''
    }
}
