import type { RetrievalResult } from '@zzx-rag-ai/contracts'
import { Bot, History, LoaderCircle, Search } from 'lucide-react'
import { useState } from 'react'

import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label, Separator } from '../../components/ui'
import { ApiServicePanel } from '../../components/workspace/ApiServicePanel'
import { KnowledgeBaseSelector, type SelectedKnowledgeBase } from '../../components/workspace/KnowledgeBaseSelector'
import { RERANK_MODELS } from '../../components/workspace/retrieval-models'
import { RetrievalSettingsPanel } from '../../components/workspace/RetrievalSettingsPanel'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'
import { useKnowledgeBaseSelection } from '../../hooks/use-knowledge-base-selection'
import { useToast } from '../../hooks/use-toast'
import { ApiRequestError } from '../../services/api'
import { searchKnowledgeBases } from '../../services/retrieval'

// 输入框为空时一键填入的示例问题，用于快速验证检索链路是否通畅。
const sampleQuery = '张三 成绩是多少？'
// 把接口异常统一转成可展示的文案，非接口错误使用兜底提示。
const getErrorMessage = (error: unknown) => (error instanceof ApiRequestError ? error.message : '请求失败，请稍后重试')

/**
 * 检索调试页：左侧挑选知识库并调整检索参数，右侧展示命中的切片与相似度，
 * 同时提供一份与当前参数同步的 API 配置面板，便于把调试结果接入业务代码。
 */
export function DebugPage() {
    const { toast } = useToast()
    const {
        knowledgeBases,
        selectedKnowledgeBases,
        knowledgeBasesLoading,
        knowledgeBasesError,
        updateSelectedKnowledgeBases,
        reloadKnowledgeBases,
    } = useKnowledgeBaseSelection('retrieval')
    const [query, setQuery] = useState('')
    // 检索参数：返回条数、最低相似度、是否开启重排以及所选重排模型。
    const [topK, setTopK] = useState(10)
    const [minScore, setMinScore] = useState(0)
    const [rerank, setRerank] = useState(false)
    const [rerankModel, setRerankModel] = useState<string>(RERANK_MODELS[0].value)
    const [results, setResults] = useState<RetrievalResult[]>([])
    // hasSearched 用于区分「尚未检索」与「检索后无命中」两种空态。
    const [hasSearched, setHasSearched] = useState(false)
    const [searching, setSearching] = useState(false)
    const [searchError, setSearchError] = useState('')

    // 知识库变化后清空旧结果，避免不同库的命中结果混在同一个列表里。
    const handleKnowledgeBasesChange = (selected: SelectedKnowledgeBase[]) => {
        updateSelectedKnowledgeBases(selected)
        setHasSearched(false)
        setResults([])
        setSearchError('')
    }

    // 查询内容非空且至少选中一个知识库才发起请求，否则直接忽略。
    const handleSearch = async () => {
        const normalizedQuery = query.trim()
        if (!normalizedQuery || selectedKnowledgeBases.length === 0) {
            return
        }

        // 先置为已检索，让右侧立即切到加载态而不是停留在引导页。
        setSearching(true)
        setHasSearched(true)
        setSearchError('')
        try {
            // denseWeight 固定 0.5；仅开启重排时才把重排模型带给后端。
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
            // 失败时清空结果，只保留错误文案供用户重试。
            setResults([])
            setSearchError(getErrorMessage(error))
        } finally {
            setSearching(false)
        }
    }

    return (
        <WorkspacePage title="检索调试" contentClassName="p-0 sm:p-0">
            <div className="grid min-h-[calc(100dvh-4rem)] gap-0 lg:h-[calc(100dvh-4rem)] lg:min-h-0 lg:grid-cols-[26rem_auto_minmax(0,1fr)]">
                {/* 左侧配置区：知识库选择、检索参数与 API 调用面板 */}
                <aside className="grid content-start gap-3 p-4 sm:p-6 lg:min-h-0 lg:overflow-y-auto lg:py-6 lg:pr-4 lg:pl-6">
                    <KnowledgeBaseSelector
                        knowledgeBases={knowledgeBases}
                        selected={selectedKnowledgeBases}
                        loading={knowledgeBasesLoading}
                        error={knowledgeBasesError}
                        onChange={handleKnowledgeBasesChange}
                        onRetry={reloadKnowledgeBases}
                    />

                    {/* 检索参数：返回条数、最低相似度与重排设置 */}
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

                    {/* 把当前参数拼成可复制的接口配置与示例请求，方便直接接入业务 */}
                    <ApiServicePanel
                        capability="retrieval"
                        capabilityName="检索"
                        defaultServiceName="知识检索服务"
                        defaultServiceDescription="提供多知识库检索能力"
                        config={{
                            knowledgeBases: selectedKnowledgeBases.map(item => ({
                                knowledgeBaseId: item.knowledgeBase.id,
                                weight: item.weight,
                            })),
                            topK,
                            minScore,
                            denseWeight: 0.5,
                            rerank,
                            ...(rerank ? { rerankModel } : {}),
                        }}
                        sampleQuery={sampleQuery}
                        disabled={selectedKnowledgeBases.length === 0}
                    />
                </aside>

                {/* 窄屏用横线、宽屏用竖线分隔左右两栏 */}
                <Separator className="lg:hidden" />
                <Separator orientation="vertical" className="hidden lg:block" />

                {/* 右侧结果区：顶部为检索表单，下方按状态切换展示内容 */}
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
                                {/* 一键填入示例问题，省去手输测试数据 */}
                                <Button type="button" variant="ghost" size="sm" onClick={() => setQuery(sampleQuery)}>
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
                        {/* 结果区状态：未检索 / 检索中 / 检索失败 / 无命中 / 命中列表 */}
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
                                {/* 命中卡片：相似度、来源文件、切片 ID、所属知识库与原文片段 */}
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
