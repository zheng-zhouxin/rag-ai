import { Card } from '../../components/ui'
import { cn } from '../../lib/utils'
import { chunkStrategies, type ChunkStrategy } from './document-model'

/**
 * 选择器的受控参数：选中值由父级表单持有，切换时通过回调回传新的策略。
 */
type ChunkStrategySelectorProps = {
    value: ChunkStrategy
    onValueChange: (value: ChunkStrategy) => void
}

/**
 * 切分策略选择器：把 document-model 中的策略渲染成单选卡片，
 * 用原生 radio 语义（radiogroup/radio + aria-checked）保证键盘与读屏可用。
 */
export function ChunkStrategySelector({ value, onValueChange }: ChunkStrategySelectorProps) {
    return (
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="切分策略">
            {chunkStrategies.map(strategy => {
                // 选中项用主色描边与浅色底强调，未选中项只在悬停时高亮边框。
                const isSelected = value === strategy.value

                return (
                    <Card
                        key={strategy.value}
                        className={cn(
                            'gap-0 py-0 shadow-none transition-colors',
                            isSelected ? 'border-primary bg-primary/5' : 'hover:border-primary/50'
                        )}
                    >
                        <button
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            className="flex min-h-28 w-full items-start gap-3 rounded-lg p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            onClick={() => onValueChange(strategy.value)}
                        >
                            <span
                                className={cn(
                                    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
                                    isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-input'
                                )}
                                aria-hidden="true"
                            >
                                {isSelected && <span className="size-1.5 rounded-full bg-current" />}
                            </span>
                            <span className="grid gap-1">
                                <span className="text-sm font-medium">{strategy.label}</span>
                                <span className="text-xs leading-5 text-muted-foreground">{strategy.description}</span>
                            </span>
                        </button>
                    </Card>
                )
            })}
        </div>
    )
}
