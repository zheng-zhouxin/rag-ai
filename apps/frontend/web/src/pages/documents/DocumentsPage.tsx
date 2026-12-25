import { CheckCircle2, FileSpreadsheet, Search, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge, Button, Card, Input, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui'
import { useKnowledgeBaseContext } from '../../layouts/knowledge-base-context'
import { getStrategyLabel } from './document-model'

export function DocumentsPage() {
    const { knowledgeBase, documents } = useKnowledgeBaseContext()
    const [keyword, setKeyword] = useState('')

    const filteredDocuments = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLocaleLowerCase()

        return documents.filter(document => document.name.toLocaleLowerCase().includes(normalizedKeyword))
    }, [documents, keyword])

    return (
        <div className="grid gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                                                    <Link to={`/knowledge-bases/${knowledgeBase.id}/chunks`}>{document.name}</Link>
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
                                        <Button variant="link" size="sm" asChild>
                                            <Link to={`/knowledge-bases/${knowledgeBase.id}/chunks`}>切片详情</Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </Card>
        </div>
    )
}
