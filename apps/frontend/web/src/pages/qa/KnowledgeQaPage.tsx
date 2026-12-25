import { Bot, SendHorizontal, UserRound } from 'lucide-react'
import type { FormEvent } from 'react'
import { useState } from 'react'

import { Avatar, AvatarFallback, Button, Card, Separator, Textarea } from '../../components/ui'
import { ApiServicePanel } from '../../components/workspace/ApiServicePanel'
import { RERANK_MODELS } from '../../components/workspace/retrieval-models'
import { RetrievalSettingsPanel } from '../../components/workspace/RetrievalSettingsPanel'
import { WorkspacePage } from '../../components/workspace/WorkspacePage'

type ChatMessage = {
    id: number
    role: 'user' | 'assistant'
    content: string
    source?: string
}

const initialMessages: ChatMessage[] = [
    {
        id: 1,
        role: 'user',
        content: '张三 的成绩是多少？',
    },
    {
        id: 2,
        role: 'assistant',
        content: '根据知识库中的 student.csv，张三 的成绩是 100 分。',
        source: '引用：student.csv · doc-1-0',
    },
]

const getAnswer = (question: string) =>
    question.includes('张三')
        ? '根据知识库中的 student.csv，张三 的成绩是 100 分。'
        : '我会根据当前知识库中的文档检索相关内容，并返回可追溯的回答。'

export function KnowledgeQaPage() {
    const [topK, setTopK] = useState(10)
    const [minScore, setMinScore] = useState(0)
    const [rerank, setRerank] = useState(false)
    const [rerankModel, setRerankModel] = useState<string>(RERANK_MODELS[0].value)
    const [query, setQuery] = useState('')
    const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        const question = query.trim()

        if (!question) {
            return
        }

        const answer: ChatMessage = {
            id: Date.now() + 1,
            role: 'assistant',
            content: getAnswer(question),
        }

        if (question.includes('张三')) {
            answer.source = '引用：student.csv · doc-1-0'
        }

        setMessages(currentMessages => [...currentMessages, { id: Date.now(), role: 'user', content: question }, answer])
        setQuery('')
    }

    return (
        <WorkspacePage title="知识问答" contentClassName="p-0 sm:p-0">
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
                        capabilityName="问答"
                        defaultServiceName="知识问答服务"
                        defaultServiceDescription="提供知识库问答能力"
                        endpoint="/api/service-calls/knowledge-qa/chat"
                        sampleQuery="张三 的成绩是多少？"
                    />
                </aside>

                <Separator className="lg:hidden" />
                <Separator orientation="vertical" className="hidden lg:block" />

                <section className="flex min-h-[42rem] min-w-0 flex-col bg-muted/40 lg:h-full lg:min-h-0">
                    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
                        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
                            {messages.map(message => {
                                const isUser = message.role === 'user'

                                return (
                                    <div key={message.id} className={isUser ? 'flex justify-end' : 'flex items-start gap-3'}>
                                        {!isUser && (
                                            <Avatar className="mt-1 size-8 shrink-0">
                                                <AvatarFallback>
                                                    <Bot className="size-4" aria-hidden="true" />
                                                </AvatarFallback>
                                            </Avatar>
                                        )}
                                        <Card
                                            className={
                                                isUser
                                                    ? 'max-w-[85%] gap-0 rounded-lg border-primary bg-primary px-4 py-3 text-primary-foreground shadow-none'
                                                    : 'max-w-[85%] gap-2 rounded-lg px-4 py-3 shadow-none'
                                            }
                                        >
                                            <p className="whitespace-pre-wrap text-sm leading-6">{message.content}</p>
                                            {message.source && <p className="text-xs text-muted-foreground">{message.source}</p>}
                                        </Card>
                                        {isUser && (
                                            <Avatar className="mt-1 ml-3 size-8 shrink-0">
                                                <AvatarFallback>
                                                    <UserRound className="size-4" aria-hidden="true" />
                                                </AvatarFallback>
                                            </Avatar>
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    <form className="shrink-0 px-4 pb-4 sm:px-6 sm:pb-6" onSubmit={handleSubmit}>
                        <div className="mx-auto grid w-full max-w-3xl gap-2 rounded-lg border bg-card p-3 shadow-sm">
                            <label className="sr-only" htmlFor="qa-query">
                                提问内容
                            </label>
                            <Textarea
                                id="qa-query"
                                value={query}
                                maxLength={1500}
                                onChange={event => setQuery(event.target.value)}
                                placeholder="请输入你的问题"
                                className="min-h-24 resize-none border-0 p-1 shadow-none focus-visible:ring-0"
                            />
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-xs text-muted-foreground">{query.length}/1500</span>
                                <Button type="submit" size="icon" disabled={!query.trim()} aria-label="发送问题">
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
