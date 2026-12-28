import * as SliderPrimitive from '@radix-ui/react-slider'
import * as React from 'react'

import { cn } from '../../lib/utils'

/**
 * 滑动输入条，基于 Radix Slider。
 * Thumb 数量由 value / defaultValue 的长度决定：传数组即为区间选择，不传则退化为单值。
 */
function Slider({ className, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>) {
    // 未提供值时按 min 兜底，保证至少渲染一个可拖拽的滑块
    const values = React.useMemo(
        () => (Array.isArray(props.value) ? props.value : Array.isArray(props.defaultValue) ? props.defaultValue : [props.min ?? 0]),
        [props.defaultValue, props.min, props.value]
    )

    return (
        <SliderPrimitive.Root
            data-slot="slider"
            className={cn('relative flex w-full touch-none items-center select-none data-[disabled]:opacity-50', className)}
            {...props}
        >
            {/* Range 为已选区间的高亮填充，宽度由 Radix 计算 */}
            <SliderPrimitive.Track
                data-slot="slider-track"
                className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-secondary"
            >
                <SliderPrimitive.Range data-slot="slider-range" className="absolute h-full bg-primary" />
            </SliderPrimitive.Track>
            {values.map((_, index) => (
                <SliderPrimitive.Thumb
                    data-slot="slider-thumb"
                    key={index}
                    className="block size-4 shrink-0 rounded-full border border-primary bg-background shadow-sm transition-[color,box-shadow] hover:ring-4 hover:ring-ring/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30 disabled:pointer-events-none"
                />
            ))}
        </SliderPrimitive.Root>
    )
}

export { Slider }
