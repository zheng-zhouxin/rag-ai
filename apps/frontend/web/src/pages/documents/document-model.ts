import type { ChunkStrategy } from '@zzx-rag-ai/contracts'

// 类型既从 contracts 透出，也在本文件内用于约束下拉项与函数入参。
export type { ChunkStrategy, DocumentItem } from '@zzx-rag-ai/contracts'

/**
 * 上传页可选的全部切分策略：label 用作卡片标题，description 说明该策略适合的文档结构。
 */
export const chunkStrategies: Array<{ value: ChunkStrategy; label: string; description: string }> = [
    { value: 'intelligent', label: '智能切分', description: '按文件结构自动切分：表格按行、PDF 按页、Markdown 按标题和段落处理。' },
    { value: 'length', label: '长度切分', description: '按固定字符数或 Token 长度拆分，便于控制片段大小和召回范围。' },
    { value: 'page', label: '页切分', description: '按 PDF 或文档页码拆分，适合需要保留页面上下文的资料。' },
    { value: 'heading', label: '标题切分', description: '识别标题层级并按章节组织内容，适合规范的 Markdown 或技术文档。' },
]

/**
 * 允许上传的扩展名白名单（统一小写），前端先按它做一次类型预校验。
 */
export const supportedDocumentExtensions = ['csv', 'docx', 'jpeg', 'jpg', 'markdown', 'md', 'pdf', 'png', 'txt', 'webp', 'xls', 'xlsx']

/**
 * 把扩展名列表拼成 input[accept] 需要的点号串，如 ".csv,.docx,…"，与白名单保持同源。
 */
export const acceptedDocumentTypes = supportedDocumentExtensions.map(extension => `.${extension}`).join(',')

/**
 * 列表页的时间展示格式（zh-CN、24 小时制），入参为 Date 对象。
 */
export const formatLocalDateTime = (value: Date) =>
    new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(value)

/**
 * 把策略枚举转成中文名称；遇到未知策略时回退为「智能切分」。
 */
export const getStrategyLabel = (strategy: ChunkStrategy) => chunkStrategies.find(item => item.value === strategy)?.label ?? '智能切分'
