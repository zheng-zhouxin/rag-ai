export type ChunkStrategy = 'intelligent' | 'length' | 'page' | 'heading'

export type DocumentItem = {
    id: string
    name: string
    status: 'completed'
    strategy: ChunkStrategy
    chunkCount: number
    importType: '本地上传'
    updatedAt: string
}

export const chunkStrategies: Array<{ value: ChunkStrategy; label: string; description: string }> = [
    { value: 'intelligent', label: '智能切分', description: '根据语义和段落结构自动识别内容边界，适合大多数混合格式文档。' },
    { value: 'length', label: '长度切分', description: '按固定字符数或 Token 长度拆分，便于控制片段大小和召回范围。' },
    { value: 'page', label: '页切分', description: '按 PDF 或文档页码拆分，适合需要保留页面上下文的资料。' },
    { value: 'heading', label: '标题切分', description: '识别标题层级并按章节组织内容，适合规范的 Markdown 或技术文档。' },
]

export const supportedDocumentExtensions = [
    'csv',
    'doc',
    'docx',
    'jpeg',
    'jpg',
    'markdown',
    'md',
    'pdf',
    'png',
    'txt',
    'webp',
    'xls',
    'xlsx',
]

export const acceptedDocumentTypes = supportedDocumentExtensions.map(extension => `.${extension}`).join(',')

export const formatLocalDateTime = (value: Date) =>
    new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(value)

export const getStrategyLabel = (strategy: ChunkStrategy) => chunkStrategies.find(item => item.value === strategy)?.label ?? '智能切分'
