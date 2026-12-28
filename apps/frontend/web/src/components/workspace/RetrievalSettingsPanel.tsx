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
    /** 最大召回条数（topK） */
    topK: number
    /** 最低相似度阈值，0~1，低于该值的结果会被过滤 */
    minScore: number
    /** 是否启用混排（rerank）二次排序 */
    rerank: boolean
    /** 启用混排时使用的模型标识，取值来自 RERANK_MODELS */
    rerankModel: string
    onTopKChange: (value: number) => void
    onMinScoreChange: (value: number) => void
    onRerankChange: (value: boolean) => void
    onRerankModelChange: (value: string) => void
}

/**
 * 检索参数面板（受控组件）。
 * 只负责展示与收集参数，检索本身由父组件触发；所有值通过 props 回传，
 * 以便父组件把同一份配置同时用于预览、调试和发布服务调用。
 */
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
    // 输入框清空时会得到 NaN/0，这里统一收敛到 1~50 的合法区间，避免把非法 topK 传给后端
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
                {/* 最大召回数量：数字输入框与滑块双向联动，输入框便于精确输入，滑块便于快速调整 */}
                <div className="grid gap-3">
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_5rem] sm:items-center">
                        <Label htmlFor="top-k">最大召回数量</Label>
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
                        aria-label="最大召回数量"
                        min={1}
                        max={50}
                        step={1}
                        value={[topK]}
                        onValueChange={([value]) => handleTopKChange(value ?? topK)}
                    />
                </div>

                <Separator />

                {/* 最低相似度：只读展示两位小数，实际取值通过滑块调整 */}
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

                {/* 混排开关：开启后才显示模型选择，未开启时后端按纯向量检索处理 */}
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

                {/* Dense 权重当前固定为 0.5，仅作展示；后续开放调节时再接入状态与回调 */}
                <div className="grid gap-2">
                    <Label htmlFor="dense-weight">Dense Weight</Label>
                    <Input id="dense-weight" value="0.50" readOnly />
                </div>
            </CardContent>
        </Card>
    )
}
