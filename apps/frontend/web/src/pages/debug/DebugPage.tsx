import type { KnowledgeBase, RetrievalResult } from '@zzx-rag-ai/contracts'
import { Bot, History, LoaderCircle, Search } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Separator } from '../../components/ui'
import { ApiServicePanel } from '../../components/workspace/ApiServicePanel'
import { KnowledgeBaseSelector, type SelectedKnowledgeBase } from '../../components/workspace/KnowledgeBaseSelector'
import { RERANK_MODELS } from '../../components/workspace/retrieval-models'
import { RetrievalSettingsPanel } from '../../components/workspace/RetrievalSettingsPanel'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'
import { useToast } from '../../hooks/use-toast'
import { getStoredUsername } from '../../lib/auth-session'
import { ApiRequestError } from '../../services/api'
import { listKnowledgeBases } from '../../services/knowledge-bases'
import { searchKnowledgeBases } from '../../services/retrieval'

const defaultQuery = '张三成绩是多少？'
const selectedKnowledgeBasesStorageKey = () => `zzx-rag-ai:retrieval:knowledge-bases:${getStoredUsername() || 'current-user'}`

const getErrorMessage = (error: unknown) => (error instanceof ApiRequestError ? error.message : '请求失败，请稍后重试')

const readSelectedKnowledgeBases = () => {
    try {
        const value = JSON.parse(localStorage.getItem(selectedKnowledgeBasesStorageKey()) ?? '[]') as unknown
        if (!Array.isArray(value)) {
            return []
        }

        const selected: Array<{ knowledgeBaseId: number; weight: number }> = []
        const ids = new Set<number>()
        for (const item of value) {
            if (!item || typeof item !== 'object') {
                continue
            }
            const { knowledgeBaseId, weight } = item as { knowledgeBaseId?: unknown; weight?: unknown }
            if (!Number.isInteger(knowledgeBaseId) || typeof weight !== 'number' || weight < 0.1 || weight > 1) {
                continue
            }
            const id = knowledgeBaseId as number
            if (!ids.has(id)) {
                selected.push({ knowledgeBaseId: id, weight })
                ids.add(id)
            }
            if (selected.length === 15) {
                break
            }
        }
        return selected
    } catch {
        return []
    }
}

const persistSelectedKnowledgeBases = (selected: SelectedKnowledgeBase[]) => {
    localStorage.setItem(
        selectedKnowledgeBasesStorageKey(),
        JSON.stringify(selected.map(item => ({ knowledgeBaseId: item.knowledgeBase.id, weight: item.weight })))
    )
}

export function DebugPage() {
    const { toast } = useToast()
    const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([])
    const [selectedKnowledgeBases, setSelectedKnowledgeBases] = useState<SelectedKnowledgeBase[]>([])
    const [knowledgeBasesLoading, setKnowledgeBasesLoading] = useState(true)
    const [knowledgeBasesError, setKnowledgeBasesError] = useState('')
    const [query, setQuery] = useState(defaultQuery)
    const [topK, setTopK] = useState(10)
    const [minScore, setMinScore] = useState(0)
    const [rerank, setRerank] = useState(false)
    const [rerankModel, setRerankModel] = useState<string>(RERANK_MODELS[0].value)
    const [results, setResults] = useState<RetrievalResult[]>([])
    const [hasSearched, setHasSearched] = useState(false)
    const [searching, setSearching] = useState(false)
    const [searchError, setSearchError] = useState('')

    const loadKnowledgeBases = useCallback(async () => {
        setKnowledgeBasesLoading(true)
        setKnowledgeBasesError('')
        try {
            const response = await listKnowledgeBases()
            const persisted = readSelectedKnowledgeBases()
            const restored = persisted.flatMap(saved => {
                const knowledgeBase = response.data.find(item => item.id === saved.knowledgeBaseId)
                return knowledgeBase ? [{ knowledgeBase, weight: saved.weight }] : []
            })
            setKnowledgeBases(response.data)
            setSelectedKnowledgeBases(restored)
            persistSelectedKnowledgeBases(restored)
        } catch (error) {
            setKnowledgeBasesError(getErrorMessage(error))
        } finally {
            setKnowledgeBasesLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadKnowledgeBases()
    }, [loadKnowledgeBases])

    const handleKnowledgeBasesChange = (selected: SelectedKnowledgeBase[]) => {
        setSelectedKnowledgeBases(selected)
        persistSelectedKnowledgeBases(selected)
        setHasSearched(false)
        setResults([])
        setSearchError('')
    }

    const handleSearch = async () => {
        const normalizedQuery = query.trim()
        if (!normalizedQuery || selectedKnowledgeBases.length === 0) {
            return
        }

        setSearching(true)
        setHasSearched(true)
        setSearchError('')
        try {
            const response = await searchKnowledgeBases({
                query: normalizedQuery,
                knowledgeBases: selectedKnowledgeBases.map(item => ({
                    knowledgeBaseId: item.knowledgeBase.id,
                    weight: item.weight,
                })),
                topK,
                minScore,
                denseWeight: 0.5,
                rerank,
                ...(rerank ? { rerankModel } : {}),
            })
            setResults(response.data.results)
            toast({
                variant: 'success',
                title: '检索完成',
                description: `返回 ${response.data.results.length} 条命中结果`,
            })
        } catch (error) {
            setResults([])
            setSearchError(getErrorMessage(error))
        } finally {
            setSearching(false)
        }
    }

    return (
        <WorkspacePage title="检索调试" contentClassName="p-0 sm:p-0">
            <div className="grid min-h-[calc(100dvh-4rem)] gap-0 lg:h-[calc(100dvh-4rem)] lg:min-h-0 lg:grid-cols-[26rem_auto_minmax(0,1fr)]">
                <aside className="grid content-start gap-3 p-4 sm:p-6 lg:min-h-0 lg:overflow-y-auto lg:py-6 lg:pr-4 lg:pl-6">
                    <KnowledgeBaseSelector
                        knowledgeBases={knowledgeBases}
                        selected={selectedKnowledgeBases}
                        loading={knowledgeBasesLoading}
                        error={knowledgeBasesError}
                        onChange={handleKnowledgeBasesChange}
                        onRetry={() => void loadKnowledgeBases()}
                    />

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
                        defaultServiceDescription="提供多知识库检索能力"
                        endpoint="/api/retrieval/search"
                        sampleQuery={defaultQuery}
                    />
                </aside>

                <Separator className="lg:hidden" />
                <Separator orientation="vertical" className="hidden lg:block" />

                <section className="relative flex min-h-[42rem] min-w-0 flex-col overflow-hidden bg-muted/40 lg:h-full lg:min-h-0">
                    <form
                        className="shrink-0 px-4 pt-4 sm:px-6 sm:pt-6"
                        onSubmit={event => {
                            event.preventDefault()
                            void handleSearch()
                        }}
                    >
                        <div className="mx-auto grid w-full max-w-3xl gap-2">
                            <div className="flex justify-end">
                                <Button type="button" variant="ghost" size="sm" onClick={() => setQuery(defaultQuery)}>
                                    <History aria-hidden="true" />
                                    检索历史
                                </Button>
                            </div>
                            <div className="flex gap-2 rounded-lg border bg-card p-3 shadow-sm">
                                <Label className="sr-only" htmlFor="retrieval-query">
                                    检索内容
                                </Label>
                                <Input
                                    id="retrieval-query"
                                    value={query}
                                    maxLength={1500}
                                    onChange={event => setQuery(event.target.value)}
                                    placeholder="请输入要检索的内容"
                                    className="border-0 shadow-none focus-visible:ring-0"
                                />
                                <Button
                                    type="submit"
                                    size="icon"
                                    disabled={!query.trim() || selectedKnowledgeBases.length === 0 || searching}
                                    aria-label="检索"
                                >
                                    {searching ? (
                                        <LoaderCircle className="animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Search aria-hidden="true" />
                                    )}
                                </Button>
                            </div>
                            {selectedKnowledgeBases.length === 0 && !knowledgeBasesLoading && (
                                <p className="text-center text-xs text-muted-foreground">请先在左侧添加参与检索的知识库</p>
                            )}
                        </div>
                    </form>

                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pt-6 sm:p-6 sm:pt-6">
                        {!hasSearched ? (
                            <div className="grid h-full min-h-80 place-items-center text-center">
                                <div className="grid max-w-sm place-items-center gap-3">
                                    <div className="grid size-12 place-items-center rounded-full border bg-background text-muted-foreground shadow-sm">
                                        <Bot className="size-6" aria-hidden="true" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium">暂无检索结果</p>
                                        <p className="mt-1 text-sm text-muted-foreground">添加知识库并输入检索内容后开始调试</p>
                                    </div>
                                </div>
                            </div>
                        ) : searching ? (
                            <div className="flex h-full min-h-80 items-center justify-center gap-2 text-sm text-muted-foreground">
                                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                                正在检索知识库
                            </div>
                        ) : searchError ? (
                            <div className="grid h-full min-h-80 place-items-center text-center">
                                <div className="grid gap-3">
                                    <p role="alert" className="text-sm text-destructive">
                                        {searchError}
                                    </p>
                                    <Button type="button" variant="outline" size="sm" onClick={() => void handleSearch()}>
                                        重新检索
                                    </Button>
                                </div>
                            </div>
                        ) : results.length === 0 ? (
                            <div className="grid h-full min-h-80 place-items-center text-center">
                                <div>
                                    <p className="text-sm font-medium">未命中相关内容</p>
                                    <p className="mt-1 text-sm text-muted-foreground">可以尝试调整查询内容、结果数量或最低相似度</p>
                                </div>
                            </div>
                        ) : (
                            <div className="mx-auto grid w-full max-w-3xl gap-3">
                                {results.map(result => (
                                    <Card key={result.chunkId} className="gap-4 py-5 shadow-none">
                                        <CardHeader className="grid gap-3 px-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                                            <Badge variant="secondary">相似度 {result.score.toFixed(2)}</Badge>
                                            <div className="min-w-0">
                                                <CardTitle className="truncate text-sm">{result.sourceName}</CardTitle>
                                                <CardDescription className="mt-1 truncate">切片 ID：{result.chunkId}</CardDescription>
                                            </div>
                                            <Badge variant="outline" className="max-w-full truncate">
                                                {result.knowledgeBaseName}
                                            </Badge>
                                        </CardHeader>
                                        <CardContent className="px-5">
                                            <div className="whitespace-pre-wrap break-words rounded-md bg-muted p-4 text-sm leading-6">
                                                {result.content}
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            </div>
        </WorkspacePage>
    )
}
