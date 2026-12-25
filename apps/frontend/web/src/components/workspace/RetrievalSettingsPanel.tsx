import { SlidersHorizontal } from 'lucide-react'

import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Input,
    Label,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Separator,
    Slider,
    Switch,
} from '../ui'
import { RERANK_MODELS } from './retrieval-models'

type RetrievalSettingsPanelProps = {
    topK: number
    minScore: number
    rerank: boolean
    rerankModel: string
    onTopKChange: (value: number) => void
    onMinScoreChange: (value: number) => void
    onRerankChange: (value: boolean) => void
    onRerankModelChange: (value: string) => void
}

export function RetrievalSettingsPanel({
    topK,
    minScore,
    rerank,
    rerankModel,
    onTopKChange,
    onMinScoreChange,
    onRerankChange,
    onRerankModelChange,
}: RetrievalSettingsPanelProps) {
    const handleTopKChange = (value: number) => {
        onTopKChange(Math.min(50, Math.max(1, value || 1)))
    }

    return (
        <Card className="h-fit gap-5 py-5 shadow-none">
            <CardHeader className="gap-2 px-5">
                <CardTitle className="flex items-center gap-2 text-sm">
                    <SlidersHorizontal className="size-4" aria-hidden="true" />
                    检索参数
                </CardTitle>
                <CardDescription>调整参数并预览知识库命中效果</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 px-5">
                <div className="grid gap-3">
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_5rem] sm:items-center">
                        <Label htmlFor="top-k">结果返回数量</Label>
                        <Input
                            id="top-k"
                            className="w-full text-center"
                            type="number"
                            min={1}
                            max={50}
                            value={topK}
                            onChange={event => handleTopKChange(Number(event.target.value))}
                        />
                    </div>
                    <Slider
                        aria-label="结果返回数量"
                        min={1}
                        max={50}
                        step={1}
                        value={[topK]}
                        onValueChange={([value]) => handleTopKChange(value ?? topK)}
                    />
                </div>

                <Separator />

                <div className="grid gap-3">
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_5rem] sm:items-center">
                        <Label>最低相似度</Label>
                        <Input className="w-full text-center" value={minScore.toFixed(2)} readOnly aria-label="最低相似度数值" />
                    </div>
                    <Slider
                        aria-label="最低相似度"
                        min={0}
                        max={1}
                        step={0.01}
                        value={[minScore]}
                        onValueChange={([value]) => onMinScoreChange(value ?? minScore)}
                    />
                </div>

                <Separator />

                <div className="flex items-center justify-between gap-4">
                    <Label htmlFor="rerank">混排模型</Label>
                    <Switch id="rerank" checked={rerank} onCheckedChange={onRerankChange} />
                </div>

                {rerank && (
                    <div className="grid gap-2">
                        <Label>选择混排模型</Label>
                        <Select value={rerankModel} onValueChange={onRerankModelChange}>
                            <SelectTrigger aria-label="选择混排模型">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {RERANK_MODELS.map(model => (
                                    <SelectItem key={model.value} value={model.value}>
                                        {model.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}

                <div className="grid gap-2">
                    <Label htmlFor="dense-weight">Dense Weight</Label>
                    <Input id="dense-weight" value="0.50" readOnly />
                </div>
            </CardContent>
        </Card>
    )
}
