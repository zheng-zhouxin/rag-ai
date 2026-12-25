import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { ArrowLeft, CheckCircle2, FileSpreadsheet, LoaderCircle, Scissors, Search, Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import {
    Badge,
    Button,
    Card,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    Input,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../../components/ui'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'
import { useToast } from '../../hooks/use-toast'
import { cn } from '../../lib/utils'
import { ApiRequestError } from '../../services/api'
import { getKnowledgeBase } from '../../services/knowledge-bases'

const supportedDocumentExtensions = ['csv', 'doc', 'docx', 'jpeg', 'jpg', 'markdown', 'md', 'pdf', 'png', 'txt', 'webp', 'xls', 'xlsx']
const acceptedDocumentTypes = supportedDocumentExtensions.map(extension => `.${extension}`).join(',')

type ChunkStrategy = 'intelligent' | 'length' | 'page' | 'heading'

const chunkStrategies: Array<{ value: ChunkStrategy; label: string; description: string }> = [
    { value: 'intelligent', label: '智能切分', description: '根据语义和段落结构自动识别内容边界，适合大多数混合格式文档。' },
    { value: 'length', label: '长度切分', description: '按固定字符数或 Token 长度拆分，便于控制片段大小和召回范围。' },
    { value: 'page', label: '页切分', description: '按 PDF 或文档页码拆分，适合需要保留页面上下文的资料。' },
    { value: 'heading', label: '标题切分', description: '识别标题层级并按章节组织内容，适合规范的 Markdown 或技术文档。' },
]

type DocumentItem = {
    id: string
    name: string
    status: 'completed'
    strategy: ChunkStrategy
    chunkCount: number
    importType: '本地上传'
    updatedAt: string
}

const formatLocalDateTime = (value: Date) =>
    new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(value)

const getStrategyLabel = (strategy: ChunkStrategy) => chunkStrategies.find(item => item.value === strategy)?.label ?? '智能切分'

export function DocumentsPage() {
    const { knowledgeBaseId } = useParams()
    const parsedKnowledgeBaseId = Number(knowledgeBaseId)
    const hasValidKnowledgeBaseId = Number.isInteger(parsedKnowledgeBaseId) && parsedKnowledgeBaseId > 0
    const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBase | null>(null)
    const [knowledgeBaseLoading, setKnowledgeBaseLoading] = useState(true)
    const [knowledgeBaseError, setKnowledgeBaseError] = useState('')
    const [documents, setDocuments] = useState<DocumentItem[]>([])
    const [keyword, setKeyword] = useState('')
    const [splitTargetId, setSplitTargetId] = useState<string | null>(null)
    const [splitStrategy, setSplitStrategy] = useState<ChunkStrategy>('intelligent')
    const { toast } = useToast()
    const splitTarget = documents.find(document => document.id === splitTargetId)

    useEffect(() => {
        if (!hasValidKnowledgeBaseId) {
            return
        }

        let active = true

        void getKnowledgeBase(parsedKnowledgeBaseId)
            .then(response => {
                if (active) {
                    setKnowledgeBase(response.data)
                    setKnowledgeBaseError('')
                }
            })
            .catch(error => {
                if (active) {
                    setKnowledgeBaseError(error instanceof ApiRequestError ? error.message : '知识库加载失败')
                }
            })
            .finally(() => {
                if (active) {
                    setKnowledgeBaseLoading(false)
                }
            })

        return () => {
            active = false
        }
    }, [hasValidKnowledgeBaseId, parsedKnowledgeBaseId])

    const displayedKnowledgeBaseError = hasValidKnowledgeBaseId ? knowledgeBaseError : '知识库地址无效'
    const displayedKnowledgeBaseLoading = hasValidKnowledgeBaseId && knowledgeBaseLoading

    const filteredDocuments = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase()

        return documents.filter(document => document.name.toLocaleLowerCase().includes(normalizedKeyword))
    }, [documents, keyword])

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]

        if (!file) {
            return
        }

        const extension = file.name.split('.').pop()?.toLocaleLowerCase() ?? ''
        if (!supportedDocumentExtensions.includes(extension)) {
            toast({ variant: 'destructive', title: '不支持该文件格式', description: '请选择 PDF、图片、Excel、Word 或 Markdown 文件' })
            event.target.value = ''
            return
        }

        const document: DocumentItem = {
            id: `doc-${documents.length + 1}`,
            name: file.name,
            status: 'completed',
            strategy: 'intelligent',
            chunkCount: 0,
            importType: '本地上传',
            updatedAt: formatLocalDateTime(new Date()),
        }

        setDocuments(currentDocuments => [...currentDocuments, document])
        toast({ title: '文档已添加', description: `${file.name} 已加入文档列表` })
        event.target.value = ''
    }

    const openSplitDialog = (document: DocumentItem) => {
        setSplitTargetId(document.id)
        setSplitStrategy(document.strategy)
    }

    const handleSplitDocument = () => {
        if (!splitTarget) {
            return
        }

        const strategyLabel = getStrategyLabel(splitStrategy)
        setDocuments(currentDocuments =>
            currentDocuments.map(document =>
                document.id === splitTarget.id
                    ? {
                          ...document,
                          strategy: splitStrategy,
                          chunkCount: document.chunkCount || 2,
                          updatedAt: formatLocalDateTime(new Date()),
                      }
                    : document
            )
        )
        setSplitTargetId(null)
        toast({ title: '文档切分完成', description: `${splitTarget.name} 已使用${strategyLabel}` })
    }

    return (
        <WorkspacePage title={knowledgeBase ? `${knowledgeBase.name} · 文档管理` : '文档管理'}>
            <div className="grid gap-5">
                <div className="flex flex-wrap items-center gap-3">
                    <Button type="button" variant="ghost" size="sm" asChild>
                        <Link to="/knowledge-bases">
                            <ArrowLeft aria-hidden="true" />
                            返回知识库
                        </Link>
                    </Button>
                    {displayedKnowledgeBaseLoading ? (
                        <span className="flex items-center gap-2 text-sm text-muted-foreground">
                            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                            正在加载知识库
                        </span>
                    ) : displayedKnowledgeBaseError ? (
                        <p role="alert" className="text-sm text-destructive">
                            {displayedKnowledgeBaseError}
                        </p>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            当前知识库：<span className="font-medium text-foreground">{knowledgeBase?.name}</span>
                        </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                        <Button asChild type="button">
                            <label>
                                <Upload aria-hidden="true" />
                                上传文档
                                <input
                                    className="hidden"
                                    type="file"
                                    accept={acceptedDocumentTypes}
                                    aria-label="选择上传文档"
                                    onChange={handleFileChange}
                                />
                            </label>
                        </Button>
                        <span className="text-xs text-muted-foreground">PDF、图片、Excel、Word、Markdown</span>
                    </div>

                    <div className="relative w-full max-w-sm">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <Input
                            className="pl-9"
                            type="search"
                            aria-label="搜索文档名称"
                            placeholder="搜索文档名称"
                            value={keyword}
                            onChange={event => setKeyword(event.target.value)}
                        />
                    </div>
                </div>

                <Card className="overflow-hidden py-0">
                    <Table>
                        <TableHeader className="bg-muted/50">
                            <TableRow>
                                <TableHead>文档名称 / ID</TableHead>
                                <TableHead>文档状态</TableHead>
                                <TableHead>处理策略</TableHead>
                                <TableHead>切片数</TableHead>
                                <TableHead>导入方式</TableHead>
                                <TableHead>更新时间</TableHead>
                                <TableHead className="text-right">操作</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredDocuments.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                                        暂无匹配的文档
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredDocuments.map(document => (
                                    <TableRow key={document.id}>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                                                    <FileSpreadsheet className="size-4" aria-hidden="true" />
                                                </div>
                                                <div className="min-w-0">
                                                    <Button variant="link" asChild className="h-auto justify-start p-0 font-medium">
                                                        <Link to="/chunks">{document.name}</Link>
                                                    </Button>
                                                    <div className="mt-1 truncate text-xs text-muted-foreground">{document.id}</div>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="secondary">
                                                <CheckCircle2 aria-hidden="true" />
                                                处理完成
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{getStrategyLabel(document.strategy)}</TableCell>
                                        <TableCell>{document.chunkCount}</TableCell>
                                        <TableCell>{document.importType}</TableCell>
                                        <TableCell>{document.updatedAt}</TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end gap-1">
                                                <Button type="button" variant="ghost" size="sm" onClick={() => openSplitDialog(document)}>
                                                    <Scissors aria-hidden="true" />
                                                    切分文档
                                                </Button>
                                                <Button variant="link" size="sm" asChild>
                                                    <Link to="/chunks">切片详情</Link>
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </Card>
            </div>

            <Dialog open={Boolean(splitTarget)} onOpenChange={open => !open && setSplitTargetId(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>切分文档</DialogTitle>
                        <DialogDescription>为 {splitTarget?.name} 选择本次切分使用的策略。</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-3" role="radiogroup" aria-label="切分策略">
                        <p className="text-sm font-medium">切分策略</p>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {chunkStrategies.map(strategy => {
                                const isSelected = splitStrategy === strategy.value

                                return (
                                    <Card
                                        key={strategy.value}
                                        className={cn(
                                            'gap-0 py-0 shadow-none transition-colors',
                                            isSelected ? 'border-primary bg-primary/5' : 'hover:border-primary/50'
                                        )}
                                    >
                                        <button
                                            type="button"
                                            role="radio"
                                            aria-checked={isSelected}
                                            className="flex min-h-28 w-full items-start gap-3 rounded-lg p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                            onClick={() => setSplitStrategy(strategy.value)}
                                        >
                                            <span
                                                className={cn(
                                                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
                                                    isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-input'
                                                )}
                                                aria-hidden="true"
                                            >
                                                {isSelected && <span className="size-1.5 rounded-full bg-current" />}
                                            </span>
                                            <span className="grid gap-1">
                                                <span className="text-sm font-medium">{strategy.label}</span>
                                                <span className="text-xs leading-5 text-muted-foreground">{strategy.description}</span>
                                            </span>
                                        </button>
                                    </Card>
                                )
                            })}
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setSplitTargetId(null)}>
                            取消
                        </Button>
                        <Button type="button" onClick={handleSplitDocument}>
                            开始切分
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </WorkspacePage>
    )
}
