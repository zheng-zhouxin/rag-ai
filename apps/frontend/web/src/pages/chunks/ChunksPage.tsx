import type { ChunkItem, DocumentItem } from '@zzx-rag-ai/contracts'
import { AlertCircle, FileText, LoaderCircle, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import {
    Button,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    Input,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Switch,
} from '../../components/ui'
import { useToast } from '../../hooks/use-toast'
import { useKnowledgeBaseContext } from '../../layouts/knowledge-base-context'
import { ApiRequestError } from '../../services/api'
import { deleteChunk, listChunks, listDocuments, updateChunkEnabled } from '../../services/documents'

/**
 * 列表时间的统一展示格式（zh-CN、24 小时制），把后端返回的 ISO 时间串转成可读文本。
 */
const formatDateTime = (value: string) =>
    new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(new Date(value))

/**
 * 切片管理页：按文档筛选、按切片 ID 搜索，并支持启用/禁用与删除单个切片。
 * 选中的文档 ID 记录在 URL query 上，从文档列表跳转过来时可直接带上筛选条件。
 */
export function ChunksPage() {
    const { knowledgeBase } = useKnowledgeBaseContext()
    // 切片与文档列表一起拉取，文档用于构造筛选下拉项。
    const [chunks, setChunks] = useState<ChunkItem[]>([])
    const [documents, setDocuments] = useState<DocumentItem[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [keyword, setKeyword] = useState('')
    // 待删除的切片，非空即代表确认弹窗打开。
    const [deleteTarget, setDeleteTarget] = useState<ChunkItem | null>(null)
    const [deleting, setDeleting] = useState(false)
    // 正在切换启用状态的切片 ID，切换期间禁用对应开关以防连点。
    const [updatingChunkId, setUpdatingChunkId] = useState<number | null>(null)
    const [searchParams, setSearchParams] = useSearchParams()
    // 筛选条件来自 URL，缺失时用 all 表示不过滤文档。
    const documentId = searchParams.get('documentId') ?? 'all'
    const { toast } = useToast()

    // 知识库切换时并行拉取切片与文档；active 标记用于丢弃卸载后返回的响应。
    useEffect(() => {
        let active = true

        void Promise.all([listChunks(knowledgeBase.id), listDocuments(knowledgeBase.id)])
            .then(([chunkResponse, documentResponse]) => {
                if (active) {
                    setChunks(chunkResponse.data)
                    setDocuments(documentResponse.data)
                    setError('')
                }
            })
            .catch(requestError => {
                if (active) {
                    setError(requestError instanceof ApiRequestError ? requestError.message : '切片列表加载失败')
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

    // 下拉项按名称排序，避免文档增删后顺序跳变。
    const documentOptions = useMemo(() => [...documents].sort((left, right) => left.name.localeCompare(right.name, 'zh-CN')), [documents])

    // 关键词只匹配切片 ID；文档筛选为 all 时不做文档维度过滤。
    const filteredChunks = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLowerCase()

        return chunks.filter(
            chunk =>
                (documentId === 'all' || chunk.documentId === Number(documentId)) &&
                (!normalizedKeyword || String(chunk.id).includes(normalizedKeyword))
        )
    }, [chunks, documentId, keyword])

    // 筛选条件写回 URL（replace 模式），刷新页面后仍能保持当前文档筛选。
    const handleDocumentChange = (value: string) => {
        if (value === 'all') {
            setSearchParams({}, { replace: true })
        } else {
            setSearchParams({ documentId: value }, { replace: true })
        }
    }

    // 删除成功后只剔除本地记录，不重新拉取整页数据。
    const handleDelete = async () => {
        if (!deleteTarget) {
            return
        }

        setDeleting(true)
        try {
            await deleteChunk(knowledgeBase.id, deleteTarget.id)
            setChunks(current => current.filter(chunk => chunk.id !== deleteTarget.id))
            toast({ variant: 'success', title: '切片已删除', description: `切片 #${deleteTarget.chunkNo + 1} 已从列表中移除。` })
            setDeleteTarget(null)
        } catch (requestError) {
            toast({
                variant: 'destructive',
                title: '删除失败',
                description: requestError instanceof ApiRequestError ? requestError.message : '切片删除失败',
            })
        } finally {
            setDeleting(false)
        }
    }

    // 用接口返回的对象覆盖本地记录，保证开关状态与服务端一致。
    const handleEnabledChange = async (chunk: ChunkItem, enabled: boolean) => {
        setUpdatingChunkId(chunk.id)
        try {
            const response = await updateChunkEnabled(knowledgeBase.id, chunk.id, enabled)
            setChunks(current => current.map(item => (item.id === response.data.id ? response.data : item)))
        } catch (requestError) {
            toast({
                variant: 'destructive',
                title: '更新失败',
                description: requestError instanceof ApiRequestError ? requestError.message : '切片启用状态更新失败',
            })
        } finally {
            setUpdatingChunkId(null)
        }
    }

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col gap-6">
            {/* 顶部工具条：切片总数 + 文档筛选 + 切片 ID 搜索 */}
            <div className="flex shrink-0 flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <span className="text-sm text-muted-foreground">共 {filteredChunks.length} 个切片</span>

                <div className="grid w-full gap-2 sm:grid-cols-2 xl:w-auto xl:grid-cols-[14rem_16rem]">
                    {/* 文档筛选：选中值直接映射到 URL query，all 表示全部文档 */}
                    <Select value={documentId} onValueChange={handleDocumentChange}>
                        <SelectTrigger aria-label="筛选文档" className="min-w-0">
                            <SelectValue placeholder="筛选文档" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">全部文档</SelectItem>
                            {documentOptions.map(document => (
                                <SelectItem key={document.id} value={String(document.id)}>
                                    {document.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <div className="relative min-w-0">
                        <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={keyword}
                            onChange={event => setKeyword(event.target.value)}
                            aria-label="搜索切片 ID"
                            placeholder="搜索切片 ID"
                            className="pl-9"
                        />
                    </div>
                </div>
            </div>

            {/* 列表四态：加载中 / 加载失败 / 无匹配结果 / 正常渲染 */}
            {loading ? (
                <div className="flex min-h-0 flex-1 items-center justify-center gap-2 rounded-lg border text-sm text-muted-foreground">
                    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                    正在加载切片
                </div>
            ) : error ? (
                <div className="flex min-h-0 flex-1 items-center justify-center gap-2 rounded-lg border text-sm text-destructive">
                    <AlertCircle className="size-4" aria-hidden="true" />
                    {error}
                </div>
            ) : filteredChunks.length === 0 ? (
                <div className="grid min-h-0 flex-1 place-items-center rounded-lg border text-sm text-muted-foreground">
                    未找到匹配的切片
                </div>
            ) : (
                <div role="list" aria-label="切片列表" className="min-h-0 min-w-0 flex-1 overflow-y-auto rounded-lg border bg-background">
                    {/* 单条切片：头部是序号与操作区，正文保留原始换行，底部是来源等元信息 */}
                    {filteredChunks.map(chunk => (
                        <article key={chunk.id} role="listitem" className="group grid min-w-0 gap-3 border-b p-3 last:border-b-0 sm:p-4">
                            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                <div className="flex min-w-0 flex-wrap items-center gap-2.5 text-xs">
                                    <span className="font-medium">{chunk.chunkNo + 1}</span>
                                    <span className="h-3 w-px bg-border" aria-hidden="true" />
                                    <span className="text-muted-foreground">{chunk.charCount} 个字符</span>
                                </div>
                                {/* 操作区在桌面端默认隐藏，悬停或键盘聚焦时才浮现 */}
                                <div className="flex shrink-0 items-center gap-2 rounded-md border bg-background p-0.5 opacity-100 shadow-sm transition-opacity sm:pointer-events-none sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100 sm:group-focus-within:pointer-events-auto sm:group-focus-within:opacity-100">
                                    <label className="flex items-center px-1.5">
                                        <Switch
                                            checked={chunk.enabled}
                                            disabled={updatingChunkId === chunk.id}
                                            aria-label={`启用切片 ${chunk.id}`}
                                            onCheckedChange={enabled => void handleEnabledChange(chunk, enabled)}
                                        />
                                    </label>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 gap-1 px-2 text-destructive hover:text-destructive [&_svg]:size-3.5"
                                        aria-label={`删除切片 ${chunk.id}`}
                                        onClick={() => setDeleteTarget(chunk)}
                                    >
                                        <Trash2 aria-hidden="true" />
                                        删除
                                    </Button>
                                </div>
                            </div>

                            <p className="min-w-0 whitespace-pre-wrap break-all text-xs leading-5 text-foreground">{chunk.content}</p>

                            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                                <span className="inline-flex min-w-0 items-center gap-1.5 break-all">
                                    <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                                    {chunk.sourceName}
                                </span>
                                <span>文档 ID {chunk.documentId}</span>
                                <span>切片 ID {chunk.id}</span>
                                <span>更新于 {formatDateTime(chunk.updatedAt)}</span>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {/* 删除确认弹窗：删除进行中不允许通过遮罩或按钮提前关闭 */}
            <Dialog open={Boolean(deleteTarget)} onOpenChange={open => !open && !deleting && setDeleteTarget(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>删除切片</DialogTitle>
                        <DialogDescription>确定删除切片 #{(deleteTarget?.chunkNo ?? 0) + 1} 吗？该操作无法撤销。</DialogDescription>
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
