import * as React from 'react'

import { cn } from '../../lib/utils'

/** 输入框属性，与原生 input 完全一致（type、value、onChange 等）。 */
export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

/**
 * 单行输入框：默认高 36px，内置聚焦环、禁用态以及 file / placeholder 样式。
 * 移动端使用 text-base（16px）避免 iOS 聚焦时自动放大页面，md 以上回落到 text-sm。
 */
const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => {
    return (
        <input
            type={type}
            className={cn(
                'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
                className
            )}
            ref={ref}
            {...props}
        />
    )
})
Input.displayName = 'Input'

export { Input }
