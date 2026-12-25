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
    loader: 'csv' | 'docx' | 'excel' | 'pdf' | 'text'
}

const imageExtensions = new Set(['.jpeg', '.jpg', '.png', '.webp'])
const textExtensions = new Set(['.md', '.markdown', '.txt'])

export class DocumentProcessor {
    async createChunks(filePath: string, fileName: string, mimeType: string, options: DocumentSplitOptions): Promise<DocumentChunkDraft[]> {
        const extension = path.extname(fileName).toLowerCase()
        if (imageExtensions.has(extension)) {
            return [
                {
                    content: `[图片文档] ${fileName}`,
                    image: await readFile(filePath),
                    mimeType: mimeType || `image/${extension.slice(1)}`,
                    metadata: { contentType: 'image', sourceName: fileName },
                },
            ]
        }

        let loadedDocuments: LoadedDocuments
        try {
            loadedDocuments = await this.loadDocuments(filePath, extension)
        } catch (error) {
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('文档加载失败，请检查文件内容是否完整', { cause: error })
        }
        const { documents, loader } = loadedDocuments
        const sourceDocuments = options.strategy === 'page' ? this.toPageDocuments(documents) : documents
        const splitDocuments = await this.createSplitter(options).splitDocuments(sourceDocuments)
        const chunks = splitDocuments.filter(document => document.pageContent.trim())

        if (chunks.length === 0) {
            throw new AiEngineError('文档没有可处理的文本内容')
        }

        return chunks.map((document, index) => ({
            content: document.pageContent.trim(),
            metadata: {
                contentType: 'text',
                loader,
                strategy: options.strategy,
                chunkNo: index,
                sourceName: fileName,
                ...(options.strategy === 'page' ? { pageNo: this.getPageNumber(document.metadata, index) } : {}),
                ...(options.strategy === 'heading' ? { sectionNo: index + 1 } : {}),
            },
        }))
    }

    private async loadDocuments(filePath: string, extension: string): Promise<LoadedDocuments> {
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
            return { documents: await this.loadSpreadsheet(filePath), loader: 'excel' }
        }
        throw new AiEngineError('暂不支持该文件格式，请上传 PDF、图片、Excel、Word 或 Markdown 文件')
    }

    private async loadSpreadsheet(filePath: string): Promise<Document[]> {
        const workbook = xlsx.read(await readFile(filePath), { type: 'buffer' })
        return workbook.SheetNames.flatMap(sheetName => {
            const sheet = workbook.Sheets[sheetName]
            if (!sheet) {
                return []
            }
            const content = xlsx.utils.sheet_to_csv(sheet).trim()
            return content ? [new Document({ pageContent: content, metadata: { sheetName, source: filePath } })] : []
        })
    }

    private createSplitter(options: DocumentSplitOptions): TextSplitter {
        const baseOptions = { chunkSize: options.chunkSize, chunkOverlap: options.chunkOverlap }
        if (options.strategy === 'length') {
            return new CharacterTextSplitter({ ...baseOptions, separator: '' })
        }
        if (options.strategy === 'heading') {
            return new MarkdownTextSplitter(baseOptions)
        }
        return new RecursiveCharacterTextSplitter({
            ...baseOptions,
            separators: ['\n\n', '\n', '。', '！', '？', '；', '，', ' ', ''],
        })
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
