import type { ChunkItem } from '@zzx-rag-ai/contracts'
import { AlertCircle, Grid2X2, List, LoaderCircle, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import {
    Badge,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Input,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
    ToggleGroup,
    ToggleGroupItem,
} from '../../components/ui'
import { useKnowledgeBaseContext } from '../../layouts/knowledge-base-context'
import { ApiRequestError } from '../../services/api'
import { listChunks } from '../../services/documents'

type ChunkView = 'card' | 'table'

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
    const { knowledgeBase } = useKnowledgeBaseContext()
    const [chunks, setChunks] = useState<ChunkItem[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [keyword, setKeyword] = useState('')
    const [view, setView] = useState<ChunkView>('card')

    useEffect(() => {
        let active = true

        void listChunks(knowledgeBase.id)
            .then(response => {
                if (active) {
                    setChunks(response.data)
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

    const filteredChunks = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLowerCase()

        return chunks.filter(chunk => !normalizedKeyword || String(chunk.id).includes(normalizedKeyword))
    }, [chunks, keyword])

    const handleViewChange = (nextView: string) => {
        if (nextView === 'card' || nextView === 'table') {
            setView(nextView)
        }
    }

    return (
        <div className="grid gap-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <span className="text-sm text-muted-foreground">共 {chunks.length} 个切片</span>

                <div className="grid w-full gap-2 sm:grid-cols-[minmax(0,1fr)_auto] xl:w-auto xl:grid-cols-[16rem_auto]">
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

                    <ToggleGroup type="single" value={view} onValueChange={handleViewChange} variant="outline" aria-label="切片展示方式">
                        <ToggleGroupItem value="card" aria-label="卡片视图" title="卡片视图">
                            <Grid2X2 />
                        </ToggleGroupItem>
                        <ToggleGroupItem value="table" aria-label="表格视图" title="表格视图">
                            <List />
                        </ToggleGroupItem>
                    </ToggleGroup>
                </div>
            </div>

            {loading ? (
                <Card>
                    <CardContent className="flex min-h-32 items-center justify-center gap-2 text-sm text-muted-foreground">
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                        正在加载切片
                    </CardContent>
                </Card>
            ) : error ? (
                <Card>
                    <CardContent className="flex min-h-32 items-center justify-center gap-2 text-sm text-destructive">
                        <AlertCircle className="size-4" aria-hidden="true" />
                        {error}
                    </CardContent>
                </Card>
            ) : filteredChunks.length === 0 ? (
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
                                    <span>{chunk.embedded ? '已向量化' : '未向量化'}</span>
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
                                <TableHead>向量化</TableHead>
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
                                    <TableCell>{chunk.embedded ? '已完成' : '未完成'}</TableCell>
                                    <TableCell>{formatDateTime(chunk.updatedAt)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Card>
            )}
        </div>
    )
}
