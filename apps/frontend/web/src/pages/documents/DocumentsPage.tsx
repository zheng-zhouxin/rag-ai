import { AlertCircle, CheckCircle2, Clock3, FileSpreadsheet, LoaderCircle, Search, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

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
import { useToast } from '../../hooks/use-toast'
import { useKnowledgeBaseContext } from '../../layouts/knowledge-base-context'
import { ApiRequestError } from '../../services/api'
import { deleteDocument, listDocuments } from '../../services/documents'
import { type DocumentItem, formatLocalDateTime, getStrategyLabel } from './document-model'

/**
 * 文档处理状态到中文文案的映射，状态值取自 contracts 中的 DocumentItem。
 */
const statusLabels: Record<DocumentItem['status'], string> = {
    pending: '等待处理',
    processing: '处理中',
    chunked: '切分完成',
    embedding: '向量化中',
    completed: '处理完成',
    failed: '处理失败',
}

/**
 * 文档列表页：展示当前知识库下所有文档及其处理状态，支持按名称搜索与删除。
 * 点击文档名或「切片详情」会带上 documentId 跳到切片页，直接定位该文档的切片。
 */
export function DocumentsPage() {
    const { knowledgeBase } = useKnowledgeBaseContext()
    const [documents, setDocuments] = useState<DocumentItem[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [keyword, setKeyword] = useState('')
    // 待删除的文档，非空即代表确认弹窗打开。
    const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null)
    const [deleting, setDeleting] = useState(false)
    const { toast } = useToast()

    // 知识库切换时重新拉取文档列表；active 用于丢弃组件卸载后才返回的响应。
    useEffect(() => {
        let active = true

        void listDocuments(knowledgeBase.id)
            .then(response => {
                if (active) {
                    setDocuments(response.data)
                    setError('')
                }
            })
            .catch(requestError => {
                if (active) {
                    setError(requestError instanceof ApiRequestError ? requestError.message : '文档列表加载失败')
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false)
                }
            })

        return () => {
            active = false
        }
    }, [knowledgeBase.id])

    // 关键词按文档名做本地过滤，忽略大小写与首尾空格。
    const filteredDocuments = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase()

        return documents.filter(document => document.name.toLocaleLowerCase().includes(normalizedKeyword))
    }, [documents, keyword])

    // 删除文档会级联删除其全部切片，成功后直接把该行从本地列表移除。
    const handleDelete = async () => {
        if (!deleteTarget) {
            return
        }

        setDeleting(true)
        try {
            await deleteDocument(knowledgeBase.id, deleteTarget.id)
            setDocuments(current => current.filter(document => document.id !== deleteTarget.id))
            toast({ variant: 'success', title: '文档已删除', description: `${deleteTarget.name} 及其切片已移除。` })
            setDeleteTarget(null)
        } catch (requestError) {
            toast({
                variant: 'destructive',
                title: '删除失败',
                description: requestError instanceof ApiRequestError ? requestError.message : '文档删除失败',
            })
        } finally {
            setDeleting(false)
        }
    }

    return (
        <div className="flex h-full min-h-0 flex-col gap-5">
            {/* 顶部工具条：上传入口、可上传类型提示与名称搜索 */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                    <Button asChild>
                        <Link to={`/knowledge-bases/${knowledgeBase.id}/documents/upload`}>
                            <Upload aria-hidden="true" />
                            上传文档
                        </Link>
                    </Button>
                    <span className="text-xs text-muted-foreground">PDF、图片、Excel、Word、Markdown</span>
                </div>

                {/* 名称搜索：纯前端过滤，随输入即时生效 */}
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

            {/* 表格容器独立滚动，让页头与通知区保持固定 */}
            <Card className="min-h-0 flex-1 gap-0 overflow-hidden py-0">
                <div role="region" aria-label="文档列表" className="min-h-0 flex-1 overflow-y-auto">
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
                            {/* 表格四态：加载中 / 加载失败 / 无匹配文档 / 数据行 */}
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                                        <span className="inline-flex items-center gap-2">
                                            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                                            正在加载文档
                                        </span>
                                    </TableCell>
                                </TableRow>
                            ) : error ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center text-sm text-destructive">
                                        {error}
                                    </TableCell>
                                </TableRow>
                            ) : filteredDocuments.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                                        暂无匹配的文档
                                    </TableCell>
                                </TableRow>
                            ) : (
                                // 每行一个文档：名称可跳到它的切片列表，状态与处理策略均只读展示
                                filteredDocuments.map(document => (
                                    <TableRow key={document.id}>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <div className="grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                                                    <FileSpreadsheet className="size-4" aria-hidden="true" />
                                                </div>
                                                <div className="min-w-0">
                                                    <Button variant="link" asChild className="h-auto justify-start p-0 font-medium">
                                                        <Link to={`/knowledge-bases/${knowledgeBase.id}/chunks?documentId=${document.id}`}>
                                                            {document.name}
                                                        </Link>
                                                    </Button>
                                                    <div className="mt-1 truncate text-xs text-muted-foreground">{document.id}</div>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {/* 状态图标按处理阶段分组：完成 / 失败 / 进行中 / 等待 */}
                                            <Badge variant={document.status === 'failed' ? 'destructive' : 'secondary'}>
                                                {document.status === 'chunked' || document.status === 'completed' ? (
                                                    <CheckCircle2 aria-hidden="true" />
                                                ) : document.status === 'failed' ? (
                                                    <AlertCircle aria-hidden="true" />
                                                ) : document.status === 'processing' || document.status === 'embedding' ? (
                                                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                                                ) : (
                                                    <Clock3 aria-hidden="true" />
                                                )}
                                                {statusLabels[document.status]}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{getStrategyLabel(document.strategy)}</TableCell>
                                        <TableCell>{document.chunkCount}</TableCell>
                                        <TableCell>{document.importType}</TableCell>
                                        <TableCell>{formatLocalDateTime(new Date(document.updatedAt))}</TableCell>
                                        <TableCell className="text-right">
                                            {/* 操作列：跳转查看切片详情，或唤起删除确认 */}
                                            <div className="inline-flex items-center gap-1">
                                                <Button variant="link" size="sm" asChild>
                                                    <Link to={`/knowledge-bases/${knowledgeBase.id}/chunks?documentId=${document.id}`}>
                                                        切片详情
                                                    </Link>
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={`删除${document.name}`}
                                                    onClick={() => setDeleteTarget(document)}
                                                >
                                                    <Trash2 aria-hidden="true" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            {/* 删除确认弹窗：会连同该文档的切片一起删除，需二次确认 */}
            <Dialog open={Boolean(deleteTarget)} onOpenChange={open => !open && !deleting && setDeleteTarget(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>删除文档</DialogTitle>
                        <DialogDescription>确定删除“{deleteTarget?.name}”吗？该文档生成的全部切片也会一并删除。</DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button type="button" variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>
                            取消
                        </Button>
                        <Button type="button" variant="destructive" disabled={deleting} onClick={() => void handleDelete()}>
                            {deleting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                            确认删除
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
