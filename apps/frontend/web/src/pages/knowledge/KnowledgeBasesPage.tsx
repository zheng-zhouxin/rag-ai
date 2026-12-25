import { Database, FileText, Layers3, Plus, Search } from 'lucide-react'
import type { FormEvent } from 'react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import {
    Badge,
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
    DialogTrigger,
    Input,
    Label,
    Textarea,
} from '../../components/ui'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'
import { useToast } from '../../hooks/use-toast'

type KnowledgeBase = {
    id: string
    name: string
    description: string
    documentCount: number
    chunkCount: number
    updatedAt: string
}

const initialKnowledgeBases: KnowledgeBase[] = [
    {
        id: 'kb-zzx',
        name: 'zzx',
        description: '学生成绩知识库',
        documentCount: 1,
        chunkCount: 2,
        updatedAt: '2026-06-29T07:59:10.000Z',
    },
]

export function KnowledgeBasesPage() {
    const [knowledgeBases, setKnowledgeBases] = useState(initialKnowledgeBases)
    const [keyword, setKeyword] = useState('')
    const [dialogOpen, setDialogOpen] = useState(false)
    const [name, setName] = useState('')
    const [description, setDescription] = useState('')
    const { toast } = useToast()

    const filteredKnowledgeBases = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase()

        return knowledgeBases.filter(item => item.name.toLocaleLowerCase().includes(normalizedKeyword))
    }, [knowledgeBases, keyword])

    const resetForm = () => {
        setName('')
        setDescription('')
    }

    const handleDialogOpenChange = (open: boolean) => {
        setDialogOpen(open)

        if (!open) {
            resetForm()
        }
    }

    const handleCreate = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()

        const normalizedName = name.trim()
        if (!normalizedName) {
            return
        }

        setKnowledgeBases(current => [
            ...current,
            {
                id: `kb-${Date.now()}`,
                name: normalizedName,
                description: description.trim(),
                documentCount: 0,
                chunkCount: 0,
                updatedAt: new Date().toISOString(),
            },
        ])
        setDialogOpen(false)
        resetForm()
        toast({
            variant: 'success',
            title: '知识库创建成功',
            description: `${normalizedName} 已添加到知识库列表。`,
        })
    }

    return (
        <WorkspacePage title="知识库">
            <div className="grid gap-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-3">
                        <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
                            <DialogTrigger asChild>
                                <Button type="button">
                                    <Plus aria-hidden="true" />
                                    创建知识库
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <form className="grid gap-4" onSubmit={handleCreate}>
                                    <DialogHeader>
                                        <DialogTitle>创建知识库</DialogTitle>
                                        <DialogDescription>填写知识库的名称和描述。</DialogDescription>
                                    </DialogHeader>

                                    <div className="grid gap-2">
                                        <Label htmlFor="knowledge-base-name">知识库名称</Label>
                                        <Input
                                            id="knowledge-base-name"
                                            autoFocus
                                            placeholder="请输入知识库名称"
                                            value={name}
                                            onChange={event => setName(event.target.value)}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="knowledge-base-description">描述</Label>
                                        <Textarea
                                            id="knowledge-base-description"
                                            placeholder="请输入知识库描述"
                                            value={description}
                                            onChange={event => setDescription(event.target.value)}
                                        />
                                    </div>

                                    <DialogFooter>
                                        <Button type="button" variant="outline" onClick={() => handleDialogOpenChange(false)}>
                                            取消
                                        </Button>
                                        <Button type="submit" disabled={!name.trim()}>
                                            创建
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

                {filteredKnowledgeBases.length > 0 ? (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {filteredKnowledgeBases.map(item => (
                            <Link
                                key={item.id}
                                to="/documents"
                                className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                                <Card className="h-full transition-colors hover:bg-muted/40">
                                    <CardHeader>
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="min-w-0">
                                                <CardTitle className="truncate text-base">{item.name}</CardTitle>
                                                <CardDescription className="mt-2 line-clamp-2 min-h-10">
                                                    {item.description || '暂无描述'}
                                                </CardDescription>
                                            </div>
                                            <Badge variant="secondary">免费版</Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="grid gap-4">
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
                                        <p className="border-t pt-4 text-xs text-muted-foreground">更新于 {item.updatedAt.slice(0, 10)}</p>
                                    </CardContent>
                                </Card>
                            </Link>
                        ))}
                    </div>
                ) : (
                    <Card>
                        <CardContent className="grid place-items-center gap-3 py-12 text-center">
                            <Database className="size-5 text-muted-foreground" aria-hidden="true" />
                            <div>
                                <p className="text-sm font-medium">未找到知识库</p>
                                <p className="mt-1 text-sm text-muted-foreground">请尝试其他知识库名称。</p>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </WorkspacePage>
    )
}
