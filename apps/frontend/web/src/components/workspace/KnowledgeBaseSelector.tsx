import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { BookOpen, Check, LoaderCircle, Plus, RefreshCw, Settings2, Trash2 } from 'lucide-react'
import { useState } from 'react'

import {
    Badge,
    Button,
    Card,
    CardContent,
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
    Slider,
    Toggle,
} from '../ui'

const MAX_KNOWLEDGE_BASES = 15

export type SelectedKnowledgeBase = {
    knowledgeBase: KnowledgeBase
    weight: number
}

type KnowledgeBaseSelectorProps = {
    knowledgeBases: KnowledgeBase[]
    selected: SelectedKnowledgeBase[]
    loading: boolean
    error: string
    onChange: (selected: SelectedKnowledgeBase[]) => void
    onRetry: () => void
}

export function KnowledgeBaseSelector({ knowledgeBases, selected, loading, error, onChange, onRetry }: KnowledgeBaseSelectorProps) {
    const [addDialogOpen, setAddDialogOpen] = useState(false)
    const [draftIds, setDraftIds] = useState<number[]>([])
    const [weightTargetId, setWeightTargetId] = useState<number | null>(null)
    const [draftWeight, setDraftWeight] = useState(1)
    const selectedIds = new Set(selected.map(item => item.knowledgeBase.id))
    const candidates = knowledgeBases.filter(item => !selectedIds.has(item.id))
    const weightTarget = selected.find(item => item.knowledgeBase.id === weightTargetId)

    const handleAddDialogOpenChange = (open: boolean) => {
        setAddDialogOpen(open)
        setDraftIds([])
    }

    const handleCandidateChange = (knowledgeBaseId: number, pressed: boolean) => {
        setDraftIds(current => {
            if (!pressed) {
                return current.filter(id => id !== knowledgeBaseId)
            }
            if (selected.length + current.length >= MAX_KNOWLEDGE_BASES) {
                return current
            }
            return [...current, knowledgeBaseId]
        })
    }

    const handleAdd = () => {
        const additions = knowledgeBases.filter(item => draftIds.includes(item.id)).map(knowledgeBase => ({ knowledgeBase, weight: 1 }))
        onChange([...selected, ...additions])
        handleAddDialogOpenChange(false)
    }

    const openWeightDialog = (item: SelectedKnowledgeBase) => {
        setWeightTargetId(item.knowledgeBase.id)
        setDraftWeight(item.weight)
    }

    const handleWeightSave = () => {
        if (!weightTarget) {
            return
        }
        onChange(selected.map(item => (item.knowledgeBase.id === weightTarget.knowledgeBase.id ? { ...item, weight: draftWeight } : item)))
        setWeightTargetId(null)
    }

    return (
        <>
            <Card className="h-fit gap-3 py-4 shadow-none">
                <CardHeader className="flex flex-row items-center justify-between gap-3 px-4">
                    <CardTitle className="text-sm">
                        知识库{' '}
                        <span className="font-normal text-muted-foreground">
                            ({selected.length}/{MAX_KNOWLEDGE_BASES})
                        </span>
                    </CardTitle>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2"
                        disabled={loading || selected.length >= MAX_KNOWLEDGE_BASES}
                        onClick={() => setAddDialogOpen(true)}
                    >
                        <Plus aria-hidden="true" />
                        添加
                    </Button>
                </CardHeader>
                <CardContent className="grid gap-2 px-4">
                    {loading ? (
                        <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground">
                            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                            正在加载知识库
                        </div>
                    ) : error ? (
                        <div className="grid justify-items-center gap-2 py-3 text-center">
                            <p role="alert" className="text-xs text-destructive">
                                {error}
                            </p>
                            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                                <RefreshCw aria-hidden="true" />
                                重新加载
                            </Button>
                        </div>
                    ) : selected.length === 0 ? (
                        <div className="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                            添加需要参与检索的知识库
                        </div>
                    ) : (
                        selected.map(item => (
                            <div
                                key={item.knowledgeBase.id}
                                className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] items-center gap-2 rounded-md border bg-muted/30 p-2.5"
                            >
                                <div className="grid size-8 shrink-0 place-items-center rounded-md border bg-background text-muted-foreground">
                                    <BookOpen className="size-4" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium">{item.knowledgeBase.name}</p>
                                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                        {item.knowledgeBase.description || '暂无描述'}
                                    </p>
                                </div>
                                <Badge variant="secondary" className="h-6 px-1.5">
                                    权重 {item.weight.toFixed(1)}
                                </Badge>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-7"
                                    aria-label={`设置${item.knowledgeBase.name}权重`}
                                    onClick={() => openWeightDialog(item)}
                                >
                                    <Settings2 aria-hidden="true" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-7"
                                    aria-label={`移除${item.knowledgeBase.name}`}
                                    onClick={() => onChange(selected.filter(current => current.knowledgeBase.id !== item.knowledgeBase.id))}
                                >
                                    <Trash2 aria-hidden="true" />
                                </Button>
                            </div>
                        ))
                    )}
                </CardContent>
            </Card>

            <Dialog open={addDialogOpen} onOpenChange={handleAddDialogOpenChange}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>添加知识库</DialogTitle>
                        <DialogDescription>选择参与本次检索调试的知识库，最多可添加 {MAX_KNOWLEDGE_BASES} 个。</DialogDescription>
                    </DialogHeader>
                    <div className="grid max-h-80 gap-2 overflow-y-auto py-1">
                        {candidates.length === 0 ? (
                            <div className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
                                暂无可添加的知识库
                            </div>
                        ) : (
                            candidates.map(item => {
                                const pressed = draftIds.includes(item.id)
                                return (
                                    <Toggle
                                        key={item.id}
                                        variant="outline"
                                        pressed={pressed}
                                        className="h-auto w-full justify-start whitespace-normal p-2.5 text-left"
                                        onPressedChange={value => handleCandidateChange(item.id, value)}
                                    >
                                        <div className="grid size-8 shrink-0 place-items-center rounded-md border bg-background text-muted-foreground">
                                            <BookOpen className="size-4" aria-hidden="true" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-medium text-foreground">{item.name}</p>
                                            <p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">
                                                {item.description || `文档 ${item.documentCount} · 切片 ${item.chunkCount}`}
                                            </p>
                                        </div>
                                        {pressed && <Check className="text-primary" aria-hidden="true" />}
                                    </Toggle>
                                )
                            })
                        )}
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" size="sm" onClick={() => handleAddDialogOpenChange(false)}>
                            取消
                        </Button>
                        <Button type="button" size="sm" disabled={draftIds.length === 0} onClick={handleAdd}>
                            添加所选知识库
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={Boolean(weightTarget)} onOpenChange={open => !open && setWeightTargetId(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>设置知识库权重</DialogTitle>
                        <DialogDescription>权重越高，这个知识库中的命中内容在结果中的排序越靠前。</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-2">
                        <div className="flex items-center justify-between gap-3">
                            <Label>{weightTarget?.knowledgeBase.name}</Label>
                            <Input className="w-20 text-center" value={draftWeight.toFixed(1)} readOnly aria-label="知识库权重" />
                        </div>
                        <Slider
                            aria-label="调整知识库权重"
                            min={0.1}
                            max={1}
                            step={0.1}
                            value={[draftWeight]}
                            onValueChange={([value]) => setDraftWeight(value ?? draftWeight)}
                        />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setWeightTargetId(null)}>
                            取消
                        </Button>
                        <Button type="button" onClick={handleWeightSave}>
                            保存
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}
