import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { TextLoader } from '@langchain/classic/document_loaders/fs/text'
import { CSVLoader } from '@langchain/community/document_loaders/fs/csv'
import { DocxLoader } from '@langchain/community/document_loaders/fs/docx'
import { PDFLoader } from '@langchain/community/document_loaders/fs/pdf'
import { Document } from '@langchain/core/documents'
import { CharacterTextSplitter, MarkdownTextSplitter, RecursiveCharacterTextSplitter, type TextSplitter } from '@langchain/textsplitters'
import xlsx from 'xlsx'

import { AiEngineError } from './errors.js'
import type { ImageUnderstandingEngine } from './image-understanding-engine.js'

// cspell:ignore defval blankrows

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

type LoadedDocuments = {
    documents: Document[]
    loader: 'csv' | 'docx' | 'excel' | 'image' | 'pdf' | 'text'
}

const imageExtensions = new Set(['.jpeg', '.jpg', '.png', '.webp'])
const textExtensions = new Set(['.md', '.markdown', '.txt'])

export class DocumentProcessor {
    constructor(private readonly imageUnderstandingEngine?: ImageUnderstandingEngine) {}

    async createChunks(filePath: string, fileName: string, mimeType: string, options: DocumentSplitOptions): Promise<DocumentChunkDraft[]> {
        const extension = path.extname(fileName).toLowerCase()
        if (imageExtensions.has(extension)) {
            if (!this.imageUnderstandingEngine) {
                throw new AiEngineError('未配置图片理解引擎，无法处理图片文档')
            }
            const imageMimeType = mimeType || `image/${extension.slice(1)}`
            const understoodText = await this.imageUnderstandingEngine.understand(await readFile(filePath), imageMimeType, fileName)
            return this.createChunkDrafts(
                [new Document({ pageContent: understoodText, metadata: { sourceName: fileName } })],
                'image',
                fileName,
                options,
                extension
            )
        }

        let loadedDocuments: LoadedDocuments
        try {
            loadedDocuments = await this.loadDocuments(filePath, extension, options.strategy)
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('文档加载失败，请检查文件内容是否完整', { cause: error })
        }
        const { documents, loader } = loadedDocuments
        const normalizedDocuments = options.strategy === 'intelligent' && loader === 'csv' ? this.normalizeCsvRows(documents) : documents
        return this.createChunkDrafts(normalizedDocuments, loader, fileName, options, extension)
    }

    private async createChunkDrafts(
        documents: Document[],
        loader: LoadedDocuments['loader'],
        fileName: string,
        options: DocumentSplitOptions,
        extension: string
    ): Promise<DocumentChunkDraft[]> {
        const sourceDocuments = options.strategy === 'page' ? this.toPageDocuments(documents) : documents
        const splitDocuments = await this.createSplitter(options, extension).splitDocuments(sourceDocuments)
        const chunks = splitDocuments.filter(document => document.pageContent.trim())

        if (chunks.length === 0) {
            throw new AiEngineError(loader === 'image' ? '图片文档没有可处理的文本内容' : '文档没有可处理的文本内容')
        }

        return chunks.map((document, index) => ({
            content: document.pageContent.trim(),
            metadata: {
                contentType: 'text',
                loader,
                strategy: options.strategy,
                chunkNo: index,
                sourceName: fileName,
                ...this.getStructuralMetadata(document.metadata, loader, options.strategy, index),
                ...(options.strategy === 'heading' ? { sectionNo: index + 1 } : {}),
            },
        }))
    }

    private async loadDocuments(filePath: string, extension: string, strategy: ChunkStrategy): Promise<LoadedDocuments> {
        if (textExtensions.has(extension)) {
            return { documents: await new TextLoader(filePath).load(), loader: 'text' }
        }
        if (extension === '.csv') {
            return { documents: await new CSVLoader(filePath).load(), loader: 'csv' }
        }
        if (extension === '.docx') {
            return { documents: await new DocxLoader(filePath).load(), loader: 'docx' }
        }
        if (extension === '.pdf') {
            return { documents: await new PDFLoader(filePath, { splitPages: true }).load(), loader: 'pdf' }
        }
        if (extension === '.xlsx' || extension === '.xls') {
            return { documents: await this.loadSpreadsheet(filePath, strategy === 'intelligent'), loader: 'excel' }
        }
        throw new AiEngineError('暂不支持该文件格式，请上传 PDF、图片、Excel、Word 或 Markdown 文件')
    }

    private async loadSpreadsheet(filePath: string, rowAware: boolean): Promise<Document[]> {
        const workbook = xlsx.read(await readFile(filePath), { type: 'buffer' })
        return workbook.SheetNames.flatMap(sheetName => {
            const sheet = workbook.Sheets[sheetName]
            if (!sheet) {
                return []
            }
            if (rowAware) {
                return this.loadSpreadsheetRows(sheet, sheetName, filePath)
            }
            const content = xlsx.utils.sheet_to_csv(sheet).trim()
            return content ? [new Document({ pageContent: content, metadata: { sheetName, source: filePath } })] : []
        })
    }

    private loadSpreadsheetRows(sheet: xlsx.WorkSheet, sheetName: string, filePath: string): Document[] {
        const rows = xlsx.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false, blankrows: true })
        const headerIndex = rows.findIndex(row => row.some(cell => this.toCellText(cell)))
        if (headerIndex === -1) {
            return []
        }

        const firstSheetRow = sheet['!ref'] ? xlsx.utils.decode_range(sheet['!ref']).s.r + 1 : 1
        const columnCount = Math.max(...rows.map(row => row.length))
        const headers = Array.from(
            { length: columnCount },
            (_, columnIndex) => this.toCellText(rows[headerIndex]?.[columnIndex]) || `列${columnIndex + 1}`
        )
        return rows.slice(headerIndex + 1).flatMap((row, rowOffset) => {
            const fields = headers.flatMap((header, columnIndex) => {
                const value = this.toCellText(row[columnIndex])
                return value ? [`${header}: ${value}`] : []
            })
            if (fields.length === 0) {
                return []
            }
            return [
                new Document({
                    pageContent: fields.join(' | '),
                    metadata: { rowNumber: firstSheetRow + headerIndex + rowOffset + 1, sheetName, source: filePath },
                }),
            ]
        })
    }

    private normalizeCsvRows(documents: Document[]): Document[] {
        return documents.map((document, index) => {
            const line = typeof document.metadata.line === 'number' ? document.metadata.line : index + 1
            return new Document({
                pageContent: document.pageContent
                    .split('\n')
                    .map(field => field.trim())
                    .filter(Boolean)
                    .join(' | '),
                metadata: { ...document.metadata, rowNumber: line + 1 },
            })
        })
    }

    private toCellText(value: unknown): string {
        return value === null || value === undefined ? '' : String(value).trim()
    }

    private createSplitter(options: DocumentSplitOptions, extension: string): TextSplitter {
        const baseOptions = { chunkSize: options.chunkSize, chunkOverlap: options.chunkOverlap }
        if (options.strategy === 'length') {
            return new CharacterTextSplitter({ ...baseOptions, separator: '' })
        }
        if (options.strategy === 'heading' || (options.strategy === 'intelligent' && ['.md', '.markdown'].includes(extension))) {
            return new MarkdownTextSplitter(baseOptions)
        }
        return new RecursiveCharacterTextSplitter({
            ...baseOptions,
            separators: ['\n\n', '\n', '。', '！', '？', '；', '，', ' ', ''],
        })
    }

    private getStructuralMetadata(
        metadata: Record<string, unknown>,
        loader: LoadedDocuments['loader'],
        strategy: ChunkStrategy,
        fallbackIndex: number
    ): Record<string, unknown> {
        if (loader === 'excel' && strategy === 'intelligent') {
            return {
                rowNumber: metadata.rowNumber,
                sheetName: metadata.sheetName,
            }
        }
        if (loader === 'csv' && strategy === 'intelligent') {
            return { rowNumber: metadata.rowNumber }
        }
        if (strategy === 'page' || (loader === 'pdf' && strategy === 'intelligent')) {
            return { pageNo: this.getPageNumber(metadata, fallbackIndex) }
        }
        return {}
    }

    private toPageDocuments(documents: Document[]): Document[] {
        return documents.flatMap((document, documentIndex) =>
            document.pageContent.split('\f').flatMap((pageContent, pageIndex) => {
                const content = pageContent.trim()
                if (!content) {
                    return []
                }
                return [
                    new Document({
                        pageContent: content,
                        metadata: {
                            ...document.metadata,
                            pageNo: this.getPageNumber(document.metadata, documentIndex + pageIndex),
                        },
                    }),
                ]
            })
        )
    }

    private getPageNumber(metadata: Record<string, unknown>, fallbackIndex: number): number {
        if (typeof metadata.pageNo === 'number') {
            return metadata.pageNo
        }
        const location = metadata.loc
        if (location && typeof location === 'object' && 'pageNumber' in location && typeof location.pageNumber === 'number') {
            return location.pageNumber
        }
        return fallbackIndex + 1
    }
}
