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

const statusLabels: Record<DocumentItem['status'], string> = {
    pending: '等待处理',
    processing: '处理中',
    chunked: '切分完成',
    embedding: '向量化中',
    completed: '处理完成',
    failed: '处理失败',
}

export function DocumentsPage() {
    const { knowledgeBase } = useKnowledgeBaseContext()
    const [documents, setDocuments] = useState<DocumentItem[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [keyword, setKeyword] = useState('')
    const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null)
    const [deleting, setDeleting] = useState(false)
    const { toast } = useToast()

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

    const filteredDocuments = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase()

        return documents.filter(document => document.name.toLocaleLowerCase().includes(normalizedKeyword))
    }, [documents, keyword])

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
