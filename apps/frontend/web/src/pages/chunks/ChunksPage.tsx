import { Grid2X2, List, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'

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
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
    Textarea,
    ToggleGroup,
    ToggleGroupItem,
} from '../../components/ui'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'
import { useToast } from '../../hooks/use-toast'

type ChunkView = 'card' | 'table'

type Chunk = {
    id: string
    documentId: string
    chunkNo: number
    sourceName: string
    content: string
    charCount: number
    updatedAt: string
}

const DOCUMENTS = [{ id: 'doc-1', name: 'student.csv' }] as const

const INITIAL_CHUNKS: Chunk[] = [
    {
        id: 'doc-1-0',
        documentId: 'doc-1',
        chunkNo: 0,
        sourceName: 'student.csv',
        content: '学生姓名: 张三\n学号: 123456\n成绩: 100',
        charCount: 29,
        updatedAt: '2026-06-29T07:59:10.000Z',
    },
    {
        id: 'doc-1-1',
        documentId: 'doc-1',
        chunkNo: 1,
        sourceName: 'student.csv',
        content: '学生姓名: alice\n学号: 123457\n成绩: 90',
        charCount: 29,
        updatedAt: '2026-06-29T07:59:10.000Z',
    },
]

const formatDateTime = (value: string) =>
    new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).format(new Date(value))

export function ChunksPage() {
    const { toast } = useToast()
    const [chunks, setChunks] = useState<Chunk[]>(INITIAL_CHUNKS)
    const [keyword, setKeyword] = useState('')
    const [documentId, setDocumentId] = useState('all')
    const [view, setView] = useState<ChunkView>('card')
    const [dialogOpen, setDialogOpen] = useState(false)
    const [manualContent, setManualContent] = useState('')
    const [manualError, setManualError] = useState('')
    const filteredChunks = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLowerCase()

        return chunks.filter(chunk => {
            const matchesDocument = documentId === 'all' || chunk.documentId === documentId
            const matchesKeyword = !normalizedKeyword || chunk.id.toLowerCase().includes(normalizedKeyword)

            return matchesDocument && matchesKeyword
        })
    }, [chunks, documentId, keyword])

    const handleDialogOpenChange = (open: boolean) => {
        setDialogOpen(open)
        if (open) {
            setManualContent('')
            setManualError('')
        }
    }

    const handleCreateChunk = () => {
        const content = manualContent.trim()
        if (!content) {
            setManualError('请输入切片内容')
            return
        }

        const nextChunkNo = chunks.reduce((maximum, chunk) => Math.max(maximum, chunk.chunkNo), -1) + 1
        const nextChunk: Chunk = {
            id: `doc-1-${nextChunkNo}`,
            documentId: 'doc-1',
            chunkNo: nextChunkNo,
            sourceName: '手动新增',
            content,
            charCount: content.length,
            updatedAt: new Date().toISOString(),
        }

        setChunks(currentChunks => [nextChunk, ...currentChunks])
        setDialogOpen(false)
        toast({ variant: 'success', title: '切片新增成功' })
    }

    const handleViewChange = (nextView: string) => {
        if (nextView === 'card' || nextView === 'table') {
            setView(nextView)
        }
    }

    return (
        <WorkspacePage title="切片管理">
            <div className="grid gap-6">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-3">
                        <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
                            <DialogTrigger asChild>
                                <Button type="button" variant="outline">
                                    <Plus />
                                    新增切片
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>新增切片</DialogTitle>
                                    <DialogDescription>手动补充需要参与知识检索的文本内容。</DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-2">
                                    <Label htmlFor="chunk-content">切片内容</Label>
                                    <Textarea
                                        id="chunk-content"
                                        value={manualContent}
                                        onChange={event => {
                                            setManualContent(event.target.value)
                                            if (manualError) setManualError('')
                                        }}
                                        aria-invalid={Boolean(manualError)}
                                        aria-describedby={manualError ? 'chunk-content-error' : undefined}
                                        placeholder="请输入切片内容"
                                        className="min-h-40 resize-none"
                                    />
                                    {manualError && (
                                        <p id="chunk-content-error" role="alert" className="text-sm text-destructive">
                                            {manualError}
                                        </p>
                                    )}
                                </div>
                                <DialogFooter>
                                    <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                                        取消
                                    </Button>
                                    <Button type="button" onClick={handleCreateChunk}>
                                        保存
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                        <span className="text-sm text-muted-foreground">共 {chunks.length} 个切片</span>
                    </div>

                    <div className="grid w-full gap-2 sm:grid-cols-[12rem_minmax(0,1fr)_auto] xl:w-auto xl:grid-cols-[12rem_16rem_auto]">
                        <Select value={documentId} onValueChange={setDocumentId}>
                            <SelectTrigger aria-label="筛选文档">
                                <SelectValue placeholder="全部文档" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">全部文档</SelectItem>
                                {DOCUMENTS.map(document => (
                                    <SelectItem key={document.id} value={document.id}>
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

                        <ToggleGroup
                            type="single"
                            value={view}
                            onValueChange={handleViewChange}
                            variant="outline"
                            aria-label="切片展示方式"
                        >
                            <ToggleGroupItem value="card" aria-label="卡片视图" title="卡片视图">
                                <Grid2X2 />
                            </ToggleGroupItem>
                            <ToggleGroupItem value="table" aria-label="表格视图" title="表格视图">
                                <List />
                            </ToggleGroupItem>
                        </ToggleGroup>
                    </div>
                </div>

                {filteredChunks.length === 0 ? (
                    <Card>
                        <CardContent className="py-10 text-center text-sm text-muted-foreground">未找到匹配的切片</CardContent>
                    </Card>
                ) : view === 'card' ? (
                    <div className="grid gap-4 xl:grid-cols-2">
                        {filteredChunks.map(chunk => (
                            <Card key={chunk.id}>
                                <CardHeader className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                                    <Badge variant="secondary">#{chunk.chunkNo + 1}</Badge>
                                    <CardTitle className="truncate text-sm">{chunk.id}</CardTitle>
                                </CardHeader>
                                <CardContent className="grid gap-4">
                                    <div className="min-h-24 whitespace-pre-wrap break-words rounded-md bg-muted p-4 text-sm leading-6">
                                        {chunk.content}
                                    </div>
                                    <CardDescription className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
                                        <span>{chunk.sourceName}</span>
                                        <span>{chunk.charCount} 个字符</span>
                                        <span>更新于 {formatDateTime(chunk.updatedAt)}</span>
                                    </CardDescription>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <Card className="overflow-hidden py-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>编号</TableHead>
                                    <TableHead>切片 ID</TableHead>
                                    <TableHead>内容</TableHead>
                                    <TableHead>来源</TableHead>
                                    <TableHead>字符数</TableHead>
                                    <TableHead>更新时间</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredChunks.map(chunk => (
                                    <TableRow key={chunk.id}>
                                        <TableCell>
                                            <Badge variant="secondary">#{chunk.chunkNo + 1}</Badge>
                                        </TableCell>
                                        <TableCell className="font-medium">{chunk.id}</TableCell>
                                        <TableCell className="min-w-64 whitespace-pre-wrap leading-6">{chunk.content}</TableCell>
                                        <TableCell>{chunk.sourceName}</TableCell>
                                        <TableCell>{chunk.charCount}</TableCell>
                                        <TableCell>{formatDateTime(chunk.updatedAt)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </Card>
                )}
            </div>
        </WorkspacePage>
    )
}
