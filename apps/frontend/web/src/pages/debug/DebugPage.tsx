import { Bot, History, Search } from 'lucide-react'
import { useState } from 'react'

import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Label, Separator, Textarea } from '../../components/ui'
import { ApiServicePanel } from '../../components/workspace/ApiServicePanel'
import { RERANK_MODELS } from '../../components/workspace/retrieval-models'
import { RetrievalSettingsPanel } from '../../components/workspace/RetrievalSettingsPanel'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'
import { useToast } from '../../hooks/use-toast'

const defaultQuery = '张三 成绩是多少？'

const retrievalResult = {
    id: 'doc-1-0',
    source: 'student.csv',
    content: '学生姓名: 张三\n成绩: 100',
    score: 0.99,
}

export function DebugPage() {
    const { toast } = useToast()
    const [query, setQuery] = useState(defaultQuery)
    const [topK, setTopK] = useState(10)
    const [minScore, setMinScore] = useState(0)
    const [rerank, setRerank] = useState(false)
    const [rerankModel, setRerankModel] = useState<string>(RERANK_MODELS[0].value)
    const [hasSearched, setHasSearched] = useState(false)

    const handleSearch = () => {
        if (!query.trim()) {
            return
        }

        setHasSearched(true)
        toast({ title: '检索完成', description: '返回 1 条命中结果' })
    }

    return (
        <WorkspacePage title="检索调试" contentClassName="p-0 sm:p-0">
            <div className="grid min-h-[calc(100dvh-4rem)] gap-0 lg:grid-cols-[19rem_auto_minmax(0,1fr)]">
                <aside className="grid content-start gap-3 p-4 sm:p-6 lg:py-6 lg:pr-4 lg:pl-6">
                    <RetrievalSettingsPanel
                        topK={topK}
                        minScore={minScore}
                        rerank={rerank}
                        rerankModel={rerankModel}
                        onTopKChange={setTopK}
                        onMinScoreChange={setMinScore}
                        onRerankChange={setRerank}
                        onRerankModelChange={setRerankModel}
                    />

                    <ApiServicePanel
                        capabilityName="检索"
                        defaultServiceName="知识检索服务"
                        defaultServiceDescription="提供知识库检索能力"
                        endpoint="/api/service-calls/knowledge-retrieval/search"
                        sampleQuery={defaultQuery}
                    />
                </aside>

                <Separator className="lg:hidden" />
                <Separator orientation="vertical" className="hidden lg:block" />

                <section className="relative flex min-h-[42rem] min-w-0 flex-col overflow-hidden bg-muted/40 lg:h-full lg:min-h-0">
                    <form
                        className="shrink-0 px-4 pt-3 sm:px-6 sm:pt-4"
                        onSubmit={event => {
                            event.preventDefault()
                            handleSearch()
                        }}
                    >
                        <div className="mx-auto grid w-full max-w-3xl gap-2">
                            <div className="flex justify-end">
                                <Button type="button" variant="ghost" size="sm" onClick={() => setQuery(defaultQuery)}>
                                    <History aria-hidden="true" />
                                    检索历史
                                </Button>
                            </div>
                            <div className="grid gap-2 rounded-lg border bg-card p-3 shadow-sm">
                                <Label className="sr-only" htmlFor="retrieval-query">
                                    检索内容
                                </Label>
                                <Textarea
                                    id="retrieval-query"
                                    value={query}
                                    maxLength={1500}
                                    onChange={event => setQuery(event.target.value)}
                                    placeholder="请输入要检索的内容"
                                    className="min-h-14 resize-none border-0 p-1 shadow-none focus-visible:ring-0"
                                />
                                <div className="flex items-center justify-between gap-3">
                                    <span className="text-xs text-muted-foreground">{query.length}/1500</span>
                                    <Button type="submit" size="icon" disabled={!query.trim()} aria-label="检索">
                                        <Search aria-hidden="true" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </form>

                    <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-5 pt-6">
                        {!hasSearched ? (
                            <div className="grid max-w-sm place-items-center gap-3 text-center">
                                <div className="grid size-12 place-items-center rounded-full border bg-background text-muted-foreground shadow-sm">
                                    <Bot className="size-6" aria-hidden="true" />
                                </div>
                                <div>
                                    <p className="text-sm font-medium">暂无检索结果</p>
                                    <p className="mt-1 text-sm text-muted-foreground">输入要检索的内容后开始检索</p>
                                </div>
                            </div>
                        ) : (
                            <Card className="w-full max-w-3xl gap-4 py-5 shadow-none">
                                <CardHeader className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-5">
                                    <Badge variant="secondary">相似度 {retrievalResult.score.toFixed(2)}</Badge>
                                    <div className="min-w-0">
                                        <CardTitle className="truncate text-sm">{retrievalResult.source}</CardTitle>
                                        <CardDescription className="mt-1 truncate">切片 ID：{retrievalResult.id}</CardDescription>
                                    </div>
                                </CardHeader>
                                <CardContent className="px-5">
                                    <div className="whitespace-pre-wrap rounded-md bg-muted p-4 text-sm leading-6">
                                        {retrievalResult.content}
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </section>
            </div>
        </WorkspacePage>
    )
}
