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

/** 切片策略：智能、按长度、按页、按标题 */
export type ChunkStrategy = 'intelligent' | 'length' | 'page' | 'heading'

/** 切片草稿，尚未入库，由上层负责持久化 */
export type DocumentChunkDraft = {
    content: string // 切片正文（已去掉首尾空白）
    image?: Buffer // 多模态场景下附带的原图，纯文本切片为空
    mimeType?: string // 附图 MIME 类型
    metadata: Record<string, unknown> // 结构化元数据，如页码、行号、切片序号
}

/** 切片参数，由调用方按策略传入 */
export type DocumentSplitOptions = {
    strategy: ChunkStrategy // 采用哪种切片策略
    chunkSize: number // 单个切片的目标长度
    chunkOverlap: number // 相邻切片之间的重叠长度
}

/** 文档加载结果，附带来源类型以便写入元数据 */
type LoadedDocuments = {
    documents: Document[] // LangChain 文档对象数组
    loader: 'csv' | 'docx' | 'excel' | 'image' | 'pdf' | 'text' // 实际使用的加载器
}

// 图片扩展名单独走理解引擎；文本类文件统一交给 TextLoader
const imageExtensions = new Set(['.jpeg', '.jpg', '.png', '.webp'])
const textExtensions = new Set(['.md', '.markdown', '.txt'])

/**
 * 文档处理器：把各种格式的文件读成文本，再按策略切成可向量化的切片。
 * 支持 PDF、图片、Excel、Word、CSV、Markdown 等格式。
 */
export class DocumentProcessor {
    // 图片理解引擎可选，未注入时直接拒绝图片文档
    constructor(private readonly imageUnderstandingEngine?: ImageUnderstandingEngine) {}

    /**
     * 入口方法：按扩展名分发加载逻辑，最终产出切片草稿。
     * @param filePath 文件在磁盘上的路径
     * @param fileName 原始文件名，用于取扩展名并写入元数据
     * @param mimeType 上传时声明的 MIME 类型
     * @param options 切片策略与长度参数
     */
    async createChunks(filePath: string, fileName: string, mimeType: string, options: DocumentSplitOptions): Promise<DocumentChunkDraft[]> {
        const extension = path.extname(fileName).toLowerCase()
        // 图片先过理解引擎转成文字，再走统一的切片流程
        if (imageExtensions.has(extension)) {
            if (!this.imageUnderstandingEngine) {
                throw new AiEngineError('未配置图片理解引擎，无法处理图片文档')
            }
            const imageMimeType = mimeType || `image/${extension.slice(1)}` // 优先用上传方声明的类型
            const understoodText = await this.imageUnderstandingEngine.understand(await readFile(filePath), imageMimeType, fileName)
            return this.createChunkDrafts(
                [new Document({ pageContent: understoodText, metadata: { sourceName: fileName } })], // 理解结果包装成单篇文档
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
            // 已带业务语义的错误直接透传，解析库抛出的异常统一包成可读提示
            if (error instanceof AiEngineError) {
                throw error
            }
            throw new AiEngineError('文档加载失败，请检查文件内容是否完整', { cause: error })
        }
        const { documents, loader } = loadedDocuments
        // CSV 在智能策略下按行整理为「列名: 值」，避免整行被当成一段
        const normalizedDocuments = options.strategy === 'intelligent' && loader === 'csv' ? this.normalizeCsvRows(documents) : documents
        return this.createChunkDrafts(normalizedDocuments, loader, fileName, options, extension)
    }

    /**
     * 把加载好的文档切分并补齐元数据。
     * 按页策略会先拆成页级文档，再在页内切片，保证切片不跨页。
     */
    private async createChunkDrafts(
        documents: Document[],
        loader: LoadedDocuments['loader'],
        fileName: string,
        options: DocumentSplitOptions,
        extension: string
    ): Promise<DocumentChunkDraft[]> {
        // 按页策略：以分页符为界先拆页
        const sourceDocuments = options.strategy === 'page' ? this.toPageDocuments(documents) : documents
        const splitDocuments = await this.createSplitter(options, extension).splitDocuments(sourceDocuments)
        // 丢掉纯空白片段，避免产生空切片
        const chunks = splitDocuments.filter(document => document.pageContent.trim())

        if (chunks.length === 0) {
            throw new AiEngineError(loader === 'image' ? '图片文档没有可处理的文本内容' : '文档没有可处理的文本内容')
        }

        return chunks.map((document, index) => ({
            content: document.pageContent.trim(),
            metadata: {
                contentType: 'text', // 切片统一按纯文本存储
                loader, // 来源加载器，便于回溯
                strategy: options.strategy,
                chunkNo: index, // 切片序号，从 0 开始
                sourceName: fileName,
                ...this.getStructuralMetadata(document.metadata, loader, options.strategy, index), // 页码/行号等结构信息
                ...(options.strategy === 'heading' ? { sectionNo: index + 1 } : {}), // 按标题切分时额外记录章节号
            },
        }))
    }

    /** 按扩展名选择对应的 LangChain 加载器，不支持的格式直接抛错 */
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

    /**
     * 解析 Excel 工作簿，逐个 sheet 产出文档。
     * rowAware 为 true 时按行生成（保留列名与真实行号），否则整表转成 CSV 文本。
     */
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
            // 非逐行模式：整表转 CSV，适合按长度/按页等不关心行结构的策略
            const content = xlsx.utils.sheet_to_csv(sheet).trim()
            return content ? [new Document({ pageContent: content, metadata: { sheetName, source: filePath } })] : []
        })
    }

    /**
     * 把单个 sheet 拆成「一行一篇文档」。
     * 第一条非空行作为表头，每行拼成「列名: 值 | 列名: 值」并记录 Excel 中的真实行号。
     */
    private loadSpreadsheetRows(sheet: xlsx.WorkSheet, sheetName: string, filePath: string): Document[] {
        const rows = xlsx.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false, blankrows: true })
        // 跳过顶部空行，找到真正的表头行
        const headerIndex = rows.findIndex(row => row.some(cell => this.toCellText(cell)))
        if (headerIndex === -1) {
            return []
        }

        // !ref 给出 sheet 的实际范围起点，用它还原 Excel 里的行号
        const firstSheetRow = sheet['!ref'] ? xlsx.utils.decode_range(sheet['!ref']).s.r + 1 : 1
        const columnCount = Math.max(...rows.map(row => row.length))
        const headers = Array.from(
            { length: columnCount },
            // 表头为空时退化成「列N」，保证每列都有名字
            (_, columnIndex) => this.toCellText(rows[headerIndex]?.[columnIndex]) || `列${columnIndex + 1}`
        )
        return rows.slice(headerIndex + 1).flatMap((row, rowOffset) => {
            // 只保留有值的单元格，避免生成大量空字段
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

    /** 把 CSVLoader 产出的整行文本整理成「值 | 值」，并补上真实行号 */
    private normalizeCsvRows(documents: Document[]): Document[] {
        return documents.map((document, index) => {
            // CSVLoader 的 line 元数据从 0 开始，缺失时按数组下标兜底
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

    /** 单元格值统一转成去掉首尾空白的字符串，null/undefined 视为空串 */
    private toCellText(value: unknown): string {
        return value === null || value === undefined ? '' : String(value).trim()
    }

    /** 按策略与文件类型选择切分器：按长度、按标题（Markdown）或递归字符切分 */
    private createSplitter(options: DocumentSplitOptions, extension: string): TextSplitter {
        const baseOptions = { chunkSize: options.chunkSize, chunkOverlap: options.chunkOverlap }
        if (options.strategy === 'length') {
            // 纯按长度切：不设分隔符，严格按字符数切
            return new CharacterTextSplitter({ ...baseOptions, separator: '' })
        }
        if (options.strategy === 'heading' || (options.strategy === 'intelligent' && ['.md', '.markdown'].includes(extension))) {
            // 标题策略，或 Markdown 走智能策略：按标题层级切分
            return new MarkdownTextSplitter(baseOptions)
        }
        // 默认递归切分：优先在段落、句号等自然边界断开，最后才按字符硬切
        return new RecursiveCharacterTextSplitter({
            ...baseOptions,
            separators: ['\n\n', '\n', '。', '！', '？', '；', '，', ' ', ''],
        })
    }

    /** 按加载器与策略补充结构信息：表格记行号，分页文档记页码 */
    private getStructuralMetadata(
        metadata: Record<string, unknown>,
        loader: LoadedDocuments['loader'],
        strategy: ChunkStrategy,
        fallbackIndex: number
    ): Record<string, unknown> {
        if (loader === 'excel' && strategy === 'intelligent') {
            // Excel 智能策略：保留行号与 sheet 名，便于溯源到具体行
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

    /** 以分页符（\f）把文档拆成页级文档，并丢弃空白页 */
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

    /** 取页码：优先用元数据的 pageNo，其次 PDF 的 loc.pageNumber，最后按序号兜底 */
    private getPageNumber(metadata: Record<string, unknown>, fallbackIndex: number): number {
        if (typeof metadata.pageNo === 'number') {
            return metadata.pageNo
        }
        // PDFLoader 把页码放在 loc.pageNumber 里（从 1 开始）
        const location = metadata.loc
        if (location && typeof location === 'object' && 'pageNumber' in location && typeof location.pageNumber === 'number') {
            return location.pageNumber
        }
        return fallbackIndex + 1
    }
}
