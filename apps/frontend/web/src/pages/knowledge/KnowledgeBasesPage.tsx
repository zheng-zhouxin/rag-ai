import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { Database, FileText, Layers3, LoaderCircle, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import type { FormEvent } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import {
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    Input,
    Label,
    Textarea,
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '../../components/ui'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'
import { useToast } from '../../hooks/use-toast'
import { ApiRequestError } from '../../services/api'
import { createKnowledgeBase, deleteKnowledgeBase, listKnowledgeBases, updateKnowledgeBase } from '../../services/knowledge-bases'

// 统一提取接口错误文案，非接口异常时使用兜底提示。
const getErrorMessage = (error: unknown) => (error instanceof ApiRequestError ? error.message : '请求失败，请稍后重试')

// 卡片上的更新日期只精确到天，不展示具体时间。
const formatUpdatedDate = (value: string) =>
    new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date(value))

/**
 * 知识库列表页：以卡片形式展示每个知识库的文档数、切片数与更新时间，
 * 支持搜索、创建、编辑与删除，其中创建和编辑复用同一个弹窗表单。
 */
export function KnowledgeBasesPage() {
    const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([])
    const [keyword, setKeyword] = useState('')
    const [dialogOpen, setDialogOpen] = useState(false)
    // 有值表示编辑模式，为空则是新建；弹窗标题与提交接口都由它区分。
    const [editingKnowledgeBase, setEditingKnowledgeBase] = useState<KnowledgeBase | null>(null)
    // 待删除的知识库，非空即代表删除确认弹窗打开。
    const [deleteTarget, setDeleteTarget] = useState<KnowledgeBase | null>(null)
    const [name, setName] = useState('')
    const [description, setDescription] = useState('')
    const [loading, setLoading] = useState(true)
    const [submitting, setSubmitting] = useState(false)
    const [deleting, setDeleting] = useState(false)
    // loadError 用于整页加载失败，formError 只在弹窗内提示。
    const [loadError, setLoadError] = useState('')
    const [formError, setFormError] = useState('')
    const { toast } = useToast()

    // 加载逻辑抽成 useCallback，供首次挂载与失败后的「重新加载」共用。
    const loadKnowledgeBases = useCallback(async () => {
        setLoading(true)
        setLoadError('')

        try {
            const response = await listKnowledgeBases()
            setKnowledgeBases(response.data)
        } catch (error) {
            setLoadError(getErrorMessage(error))
        } finally {
            setLoading(false)
        }
    }, [])

    // 首次进入页面时加载一次列表。
    useEffect(() => {
        void loadKnowledgeBases()
    }, [loadKnowledgeBases])

    // 卡片搜索按名称过滤，不区分大小写，随输入即时生效。
    const filteredKnowledgeBases = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase()

        return knowledgeBases.filter(item => item.name.toLocaleLowerCase().includes(normalizedKeyword))
    }, [knowledgeBases, keyword])

    // 清空表单与错误，同时退出编辑模式。
    const resetForm = () => {
        setEditingKnowledgeBase(null)
        setName('')
        setDescription('')
        setFormError('')
    }

    // 仅在真正关闭时重置，避免关闭动画过程中表单内容突然被清空。
    const handleDialogOpenChange = (open: boolean) => {
        setDialogOpen(open)

        if (!open) {
            resetForm()
        }
    }

    const openCreateDialog = () => {
        resetForm()
        setDialogOpen(true)
    }

    // 编辑入口先把当前值回填到表单，提交时按 editingKnowledgeBase 走更新接口。
    const openEditDialog = (knowledgeBase: KnowledgeBase) => {
        setEditingKnowledgeBase(knowledgeBase)
        setName(knowledgeBase.name)
        setDescription(knowledgeBase.description ?? '')
        setFormError('')
        setDialogOpen(true)
    }

    // 按是否处于编辑模式分流到更新或创建，成功后只做列表局部替换，不整页刷新。
    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        const normalizedName = name.trim()
        if (!normalizedName) {
            return
        }

        setSubmitting(true)
        setFormError('')

        try {
            const input = { name: normalizedName, description: description.trim() }
            if (editingKnowledgeBase) {
                const response = await updateKnowledgeBase(editingKnowledgeBase.id, input)
                setKnowledgeBases(current => current.map(item => (item.id === response.data.id ? response.data : item)))
                toast({ variant: 'success', title: '知识库已更新', description: `${response.data.name} 的信息已保存。` })
            } else {
                const response = await createKnowledgeBase(input)
                setKnowledgeBases(current => [response.data, ...current])
                toast({ variant: 'success', title: '知识库创建成功', description: `${response.data.name} 已添加到知识库列表。` })
            }

            setDialogOpen(false)
            resetForm()
        } catch (error) {
            setFormError(getErrorMessage(error))
        } finally {
            setSubmitting(false)
        }
    }

    // 删除成功后从本地列表移除该卡片，其余数据保持不动。
    const handleDelete = async () => {
        if (!deleteTarget) {
            return
        }

        setDeleting(true)
        try {
            await deleteKnowledgeBase(deleteTarget.id)
            setKnowledgeBases(current => current.filter(item => item.id !== deleteTarget.id))
            toast({ variant: 'success', title: '知识库已删除', description: `${deleteTarget.name} 已从列表中移除。` })
            setDeleteTarget(null)
        } catch (error) {
            toast({ variant: 'destructive', title: '删除失败', description: getErrorMessage(error) })
        } finally {
            setDeleting(false)
        }
    }

    return (
        <WorkspacePage title="知识库">
            <div className="grid gap-6">
                {/* 顶部：创建入口、知识库总数与名称搜索框 */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-3">
                        {/* 创建与编辑共用的弹窗：标题、按钮文案与提交行为都随模式变化 */}
                        <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
                            <Button type="button" onClick={openCreateDialog}>
                                <Plus aria-hidden="true" />
                                创建知识库
                            </Button>
                            <DialogContent>
                                <form className="grid gap-4" onSubmit={handleSubmit}>
                                    <DialogHeader>
                                        <DialogTitle>{editingKnowledgeBase ? '编辑知识库' : '创建知识库'}</DialogTitle>
                                        <DialogDescription>
                                            {editingKnowledgeBase ? '修改知识库的名称和描述。' : '填写知识库的名称和描述。'}
                                        </DialogDescription>
                                    </DialogHeader>

                                    <div className="grid gap-2">
                                        <Label htmlFor="knowledge-base-name">知识库名称</Label>
                                        <Input
                                            id="knowledge-base-name"
                                            autoFocus
                                            placeholder="请输入知识库名称"
                                            maxLength={100}
                                            value={name}
                                            onChange={event => {
                                                setName(event.target.value)
                                                setFormError('')
                                            }}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="knowledge-base-description">描述</Label>
                                        <Textarea
                                            id="knowledge-base-description"
                                            placeholder="请输入知识库描述"
                                            maxLength={1000}
                                            value={description}
                                            onChange={event => {
                                                setDescription(event.target.value)
                                                setFormError('')
                                            }}
                                        />
                                    </div>

                                    {formError && (
                                        <p role="alert" className="text-sm text-destructive">
                                            {formError}
                                        </p>
                                    )}

                                    <DialogFooter>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            disabled={submitting}
                                            onClick={() => handleDialogOpenChange(false)}
                                        >
                                            取消
                                        </Button>
                                        <Button type="submit" disabled={!name.trim() || submitting}>
                                            {submitting && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                                            {editingKnowledgeBase ? '保存' : '创建'}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>
                        <span className="text-sm text-muted-foreground">共 {knowledgeBases.length} 个知识库</span>
                    </div>

                    <div className="relative w-full sm:max-w-sm">
                        <Search
                            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <Input
                            className="pl-9"
                            type="search"
                            aria-label="搜索知识库名称"
                            placeholder="搜索知识库名称"
                            value={keyword}
                            onChange={event => setKeyword(event.target.value)}
                        />
                    </div>
                </div>

                {/* 列表四态：加载中 / 加载失败 / 有数据 / 空列表 */}
                {loading ? (
                    <div className="flex min-h-96 items-center justify-center gap-2 text-sm text-muted-foreground">
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                        正在加载知识库
                    </div>
                ) : loadError ? (
                    <Card>
                        <CardContent className="grid place-items-center gap-3 py-12 text-center">
                            <p role="alert" className="text-sm text-destructive">
                                {loadError}
                            </p>
                            <Button type="button" variant="outline" size="sm" onClick={() => void loadKnowledgeBases()}>
                                <RefreshCw aria-hidden="true" />
                                重新加载
                            </Button>
                        </CardContent>
                    </Card>
                ) : filteredKnowledgeBases.length > 0 ? (
                    // 卡片网格：整卡可点进入详情，操作按钮用 z-20 浮在链接之上
                    <TooltipProvider>
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {filteredKnowledgeBases.map(item => (
                                <Card key={item.id} className="relative h-full cursor-pointer transition-colors hover:bg-muted/40">
                                    <Link
                                        to={`/knowledge-bases/${item.id}`}
                                        aria-label={`管理${item.name}`}
                                        className="absolute inset-0 z-10 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    />
                                    <CardHeader>
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="min-w-0">
                                                <CardTitle className="truncate text-base">{item.name}</CardTitle>
                                                <CardDescription className="mt-2 line-clamp-2 min-h-10">
                                                    {item.description || '暂无描述'}
                                                </CardDescription>
                                            </div>
                                            <div className="relative z-20 flex shrink-0 items-center gap-1">
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={`编辑${item.name}`}
                                                            onClick={() => openEditDialog(item)}
                                                        >
                                                            <Pencil aria-hidden="true" />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>编辑知识库</TooltipContent>
                                                </Tooltip>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={`删除${item.name}`}
                                                            onClick={() => setDeleteTarget(item)}
                                                        >
                                                            <Trash2 aria-hidden="true" />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>删除知识库</TooltipContent>
                                                </Tooltip>
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="grid gap-4">
                                        {/* 规模概览：文档数与切片数，末行为最后更新时间 */}
                                        <div className="grid grid-cols-2 gap-3 text-sm">
                                            <div className="flex items-center gap-2 text-muted-foreground">
                                                <FileText className="size-4" aria-hidden="true" />
                                                <span>文档 {item.documentCount}</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-muted-foreground">
                                                <Layers3 className="size-4" aria-hidden="true" />
                                                <span>切片 {item.chunkCount}</span>
                                            </div>
                                        </div>
                                        <p className="text-xs text-muted-foreground">更新于 {formatUpdatedDate(item.updatedAt)}</p>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </TooltipProvider>
                ) : (
                    <div className="grid min-h-96 place-items-center text-center">
                        <div className="grid justify-items-center gap-3 text-muted-foreground">
                            <Database className="size-8" aria-hidden="true" />
                            <div className="grid gap-1">
                                <p className="text-sm font-medium text-foreground">{keyword.trim() ? '未找到知识库' : '暂无知识库'}</p>
                                <p className="text-sm">
                                    {keyword.trim() ? '请尝试其他知识库名称。' : '创建一个知识库，开始管理你的内容。'}
                                </p>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* 删除确认弹窗：提示该操作会连带移除知识库下的关联数据 */}
            <Dialog open={Boolean(deleteTarget)} onOpenChange={open => !open && !deleting && setDeleteTarget(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>删除知识库</DialogTitle>
                        <DialogDescription>确定删除“{deleteTarget?.name}”吗？该操作将同时移除这个知识库下关联的数据。</DialogDescription>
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
        </WorkspacePage>
    )
}
