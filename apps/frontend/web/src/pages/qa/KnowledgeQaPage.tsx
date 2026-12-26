import type { KnowledgeQaStats, RetrievalResult } from '@zzx-rag-ai/contracts'
import { Bot, Brain, ChevronDown, ChevronUp, Database, FileText, LoaderCircle, SendHorizontal } from 'lucide-react'
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { useState } from 'react'

import { Badge, Button, Card, Separator, Textarea } from '../../components/ui'
import { ApiServicePanel } from '../../components/workspace/ApiServicePanel'
import { KnowledgeBaseSelector, type SelectedKnowledgeBase } from '../../components/workspace/KnowledgeBaseSelector'
import { RERANK_MODELS } from '../../components/workspace/retrieval-models'
import { RetrievalSettingsPanel } from '../../components/workspace/RetrievalSettingsPanel'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'
import { useKnowledgeBaseSelection } from '../../hooks/use-knowledge-base-selection'
import { ApiRequestError } from '../../services/api'
import { streamKnowledgeBase } from '../../services/knowledge-qa'

type AssistantStage = 'retrieving' | 'reasoning' | 'answering' | 'done' | 'error'

type ChatMessage = {
    id: number
    role: 'user' | 'assistant'
    content: string
    query?: string
    sources?: RetrievalResult[]
    thinking?: string
    stage?: AssistantStage
    stats?: KnowledgeQaStats
    retrievalCompleted?: boolean
}

const getErrorMessage = (error: unknown) => (error instanceof ApiRequestError ? error.message : '请求失败，请稍后重试')

const stripTrailingSourceCitation = (text: string) => text.replace(/\s*\[(?:资料\s*\d+(?:\s*[,，]\s*资料\s*\d+)*)\]\s*$/u, '')

type ProcessPanelProps = {
    icon: typeof Database
    title: string
    summary: ReactNode
    children: ReactNode
    defaultOpen?: boolean
}

function ProcessPanel({ icon: Icon, title, summary, children, defaultOpen = true }: ProcessPanelProps) {
    const [open, setOpen] = useState(defaultOpen)

    return (
        <Card className="gap-0 overflow-hidden border-0 bg-muted/60 py-0 shadow-none">
            <Button
                type="button"
                variant="ghost"
                className="h-auto w-full justify-start rounded-none px-4 py-3 text-left font-normal hover:bg-muted/80"
                aria-label={`${open ? '收起' : '展开'}${title}`}
                aria-expanded={open}
                onClick={() => setOpen(current => !current)}
            >
                <div className="grid size-7 shrink-0 place-items-center rounded-md bg-background text-muted-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                        <p className="truncate text-sm font-medium">{title}</p>
                        <span className="truncate text-sm text-muted-foreground">{summary}</span>
                    </div>
                </div>
                {open ? <ChevronUp className="shrink-0" aria-hidden="true" /> : <ChevronDown className="shrink-0" aria-hidden="true" />}
            </Button>
            {open && <div className="px-4 py-4">{children}</div>}
        </Card>
    )
}

function RetrievalProcess({ query, sources, state }: { query: string; sources: RetrievalResult[]; state: 'loading' | 'done' | 'error' }) {
    const [expandedSourceIds, setExpandedSourceIds] = useState<Set<number>>(new Set())

    const toggleSource = (chunkId: number) => {
        setExpandedSourceIds(current => {
            const next = new Set(current)
            if (next.has(chunkId)) {
                next.delete(chunkId)
            } else {
                next.add(chunkId)
            }
            return next
        })
    }

    return (
        <ProcessPanel
            key={state}
            icon={Database}
            title="知识库搜索"
            defaultOpen={state === 'loading'}
            summary={
                state === 'loading' ? (
                    <span className="flex items-center gap-1.5">
                        <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                        正在检索
                    </span>
                ) : state === 'error' ? (
                    <span className="text-destructive">检索失败</span>
                ) : (
                    `命中 ${sources.length} 条`
                )
            }
        >
            <div className="grid gap-3">
                <p className="text-sm leading-6 text-muted-foreground">{query}</p>
                {state === 'loading' ? (
                    <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                        正在匹配相关知识库切片
                    </div>
                ) : state === 'error' ? (
                    <p className="py-2 text-sm text-destructive">知识库检索未完成</p>
                ) : (
                    <div className="grid gap-2">
                        <p className="text-sm font-medium">检索结果（{sources.length}）</p>
                        {sources.length === 0 ? (
                            <div className="rounded-md bg-background/50 px-3 py-4 text-sm text-muted-foreground">未命中相关资料</div>
                        ) : (
                            sources.map(source => {
                                const expanded = expandedSourceIds.has(source.chunkId)
                                return (
                                    <div key={source.chunkId} className="overflow-hidden rounded-md bg-background/50">
                                        <button
                                            type="button"
                                            className="flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/60"
                                            aria-expanded={expanded}
                                            aria-label={`${expanded ? '收起' : '展开'}${source.sourceName}`}
                                            onClick={() => toggleSource(source.chunkId)}
                                        >
                                            <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                            <span className="min-w-0 flex-1 truncate">{source.sourceName}</span>
                                            <span className="shrink-0 text-xs text-muted-foreground">
                                                得分 <span className="font-medium text-primary">{source.score.toFixed(2)}</span>
                                            </span>
                                            {expanded ? (
                                                <ChevronUp className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                            ) : (
                                                <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                                            )}
                                        </button>
                                        {expanded && (
                                            <div className="bg-muted/40 px-3 py-3">
                                                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-muted-foreground">
                                                    {source.content}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )
                            })
                        )}
                    </div>
                )}
            </div>
        </ProcessPanel>
    )
}

function AssistantMessage({ message }: { message: ChatMessage }) {
    const sources = message.sources ?? []
    const stage = message.stage ?? 'done'
    const retrievalState = stage === 'retrieving' ? 'loading' : message.retrievalCompleted ? 'done' : 'error'
    const reasoning = message.thinking ?? ''
    const reasoningActive = stage === 'reasoning'
    const answerVisible = stage === 'answering' || stage === 'done' || stage === 'error'
    const formatDuration = (durationMs: number) => (durationMs >= 1000 ? `${(durationMs / 1000).toFixed(2)}s` : `${durationMs}ms`)

    return (
        <div className="flex items-start">
            <div className="grid w-full min-w-0 gap-3">
                <RetrievalProcess query={message.query ?? ''} sources={sources} state={retrievalState} />
                {message.retrievalCompleted && (
                    <ProcessPanel
                        key={reasoningActive ? 'reasoning' : 'complete'}
                        icon={Brain}
                        title="深度思考"
                        defaultOpen={reasoningActive}
                        summary={
                            reasoningActive ? (
                                <span className="flex items-center gap-1.5">
                                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                                    正在思考
                                </span>
                            ) : stage === 'error' ? (
                                <span className="text-destructive">思考中断</span>
                            ) : (
                                '已完成'
                            )
                        }
                    >
                        {reasoning ? (
                            <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{reasoning}</p>
                        ) : reasoningActive ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                                等待模型返回思考内容
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">模型未返回深度思考内容</p>
                        )}
                    </ProcessPanel>
                )}
                {answerVisible && (
                    <div className="grid gap-3 px-1">
                        {stage === 'answering' && !message.content ? (
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                                正在生成答案
                            </div>
                        ) : (
                            <p className={`whitespace-pre-wrap text-sm leading-7 ${stage === 'error' ? 'text-destructive' : ''}`}>
                                {message.content}
                            </p>
                        )}
                        {stage !== 'error' && (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <span>回答基于 {sources.length} 条知识库资料生成</span>
                                {sources.length > 0 && <Badge variant="secondary">可追溯</Badge>}
                            </div>
                        )}
                        {stage === 'done' && message.stats && (
                            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
                                <span>耗时：{formatDuration(message.stats.durationMs)}</span>
                                <span className="border-l pl-3">输入 Tokens：{message.stats.inputTokens ?? '--'}</span>
                                <span className="border-l pl-3">输出 Tokens：{message.stats.outputTokens ?? '--'}</span>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

export function KnowledgeQaPage() {
    const {
        knowledgeBases,
        selectedKnowledgeBases,
        knowledgeBasesLoading,
        knowledgeBasesError,
        updateSelectedKnowledgeBases,
        reloadKnowledgeBases,
    } = useKnowledgeBaseSelection('knowledge-qa')
    const [topK, setTopK] = useState(10)
    const [minScore, setMinScore] = useState(0)
    const [rerank, setRerank] = useState(false)
    const [rerankModel, setRerankModel] = useState<string>(RERANK_MODELS[0].value)
    const [query, setQuery] = useState('')
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    const handleKnowledgeBasesChange = (selected: SelectedKnowledgeBase[]) => {
        updateSelectedKnowledgeBases(selected)
        setError('')
    }

    const handleQueryKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
        }
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const question = query.trim()

        if (!question || selectedKnowledgeBases.length === 0 || loading) {
            return
        }

        const messageId = Date.now()
        const assistantMessageId = messageId + 1
        setMessages(currentMessages => [
            ...currentMessages,
            { id: messageId, role: 'user', content: question },
            {
                id: assistantMessageId,
                role: 'assistant',
                content: '',
                query: question,
                sources: [],
                thinking: '',
                stage: 'retrieving',
                retrievalCompleted: false,
            },
        ])
        setQuery('')
        setError('')
        setLoading(true)
        try {
            await streamKnowledgeBase(
                {
                    query: question,
                    knowledgeBases: selectedKnowledgeBases.map(item => ({
                        knowledgeBaseId: item.knowledgeBase.id,
                        weight: item.weight,
                    })),
                    topK,
                    minScore,
                    denseWeight: 0.5,
                    rerank,
                    ...(rerank ? { rerankModel } : {}),
                },
                streamEvent => {
                    if (streamEvent.type === 'error') {
                        setError(streamEvent.message)
                    }
                    setMessages(currentMessages =>
                        currentMessages.map(message => {
                            if (message.id !== assistantMessageId) {
                                return message
                            }
                            if (streamEvent.type === 'retrieval') {
                                return {
                                    ...message,
                                    query: streamEvent.query,
                                    sources: streamEvent.sources,
                                    stage: 'reasoning',
                                    retrievalCompleted: true,
                                }
                            }
                            if (streamEvent.type === 'reasoning_delta') {
                                return {
                                    ...message,
                                    thinking: `${message.thinking ?? ''}${streamEvent.content}`,
                                    stage: 'reasoning',
                                }
                            }
                            if (streamEvent.type === 'answer_delta') {
                                return {
                                    ...message,
                                    content: stripTrailingSourceCitation(`${message.content}${streamEvent.content}`),
                                    stage: 'answering',
                                }
                            }
                            if (streamEvent.type === 'done') {
                                return { ...message, stage: 'done', stats: streamEvent.stats }
                            }
                            return { ...message, content: streamEvent.message, stage: 'error' }
                        })
                    )
                }
            )
        } catch (requestError) {
            const message = getErrorMessage(requestError)
            setError(message)
            setMessages(currentMessages =>
                currentMessages.map(item => (item.id === assistantMessageId ? { ...item, content: message, stage: 'error' } : item))
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <WorkspacePage title="知识问答" contentClassName="p-0 sm:p-0">
            <div className="grid min-h-[calc(100dvh-4rem)] gap-0 lg:h-[calc(100dvh-4rem)] lg:min-h-0 lg:grid-cols-[26rem_auto_minmax(0,1fr)]">
                <aside className="grid content-start gap-3 p-4 sm:p-6 lg:min-h-0 lg:overflow-y-auto lg:py-6 lg:pr-4 lg:pl-6">
                    <KnowledgeBaseSelector
                        knowledgeBases={knowledgeBases}
                        selected={selectedKnowledgeBases}
                        loading={knowledgeBasesLoading}
                        error={knowledgeBasesError}
                        onChange={handleKnowledgeBasesChange}
                        onRetry={reloadKnowledgeBases}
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
                        capability="knowledge_qa"
                        capabilityName="问答"
                        defaultServiceName="知识问答服务"
                        defaultServiceDescription="提供知识库问答能力"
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
                        sampleQuery="张三 的成绩是多少？"
                        disabled={selectedKnowledgeBases.length === 0}
                    />
                </aside>

                <Separator className="lg:hidden" />
                <Separator orientation="vertical" className="hidden lg:block" />

                <section className="flex min-h-[42rem] min-w-0 flex-col overflow-hidden bg-muted/40 lg:h-full lg:min-h-0">
                    <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
                            {messages.length === 0 ? (
                                <div className="grid min-h-80 flex-1 place-items-center text-center">
                                    <div className="grid max-w-sm place-items-center gap-3">
                                        <div className="grid size-12 place-items-center rounded-full border bg-background text-muted-foreground shadow-sm">
                                            <Bot className="size-6" aria-hidden="true" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium">开始知识问答</p>
                                            <p className="mt-1 text-sm text-muted-foreground">添加知识库并输入问题后开始对话</p>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                messages.map(message => {
                                    if (message.role === 'assistant') {
                                        return <AssistantMessage key={message.id} message={message} />
                                    }

                                    return (
                                        <div key={message.id} className="flex justify-end">
                                            <Card className="max-w-[85%] gap-0 rounded-lg border-primary bg-primary px-4 py-3 text-primary-foreground shadow-none">
                                                <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
                                            </Card>
                                        </div>
                                    )
                                })
                            )}
                        </div>
                    </div>

                    <form className="shrink-0 px-4 pb-4 sm:px-6 sm:pb-6" onSubmit={event => void handleSubmit(event)}>
                        <div className="mx-auto grid w-full max-w-3xl gap-2 rounded-lg border bg-card p-3 shadow-sm">
                            <label className="sr-only" htmlFor="qa-query">
                                提问内容
                            </label>
                            <Textarea
                                id="qa-query"
                                value={query}
                                maxLength={1500}
                                onChange={event => setQuery(event.target.value)}
                                onKeyDown={handleQueryKeyDown}
                                placeholder="请输入你的问题"
                                disabled={loading}
                                className="min-h-24 resize-none border-0 p-1 shadow-none focus-visible:ring-0"
                            />
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex min-w-0 items-center gap-2">
                                    <span className="text-xs text-muted-foreground">{query.length}/1500</span>
                                    {error && (
                                        <span role="alert" className="truncate text-xs text-destructive">
                                            {error}
                                        </span>
                                    )}
                                </div>
                                <Button
                                    type="submit"
                                    size="icon"
                                    disabled={!query.trim() || selectedKnowledgeBases.length === 0 || loading}
                                    aria-label="发送问题"
                                >
                                    <SendHorizontal aria-hidden="true" />
                                </Button>
                            </div>
                        </div>
                    </form>
                </section>
            </div>
        </WorkspacePage>
    )
}
