import * as TogglePrimitive from '@radix-ui/react-toggle'
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '../../lib/utils'

/**
 * 切换按钮的变体样式，同时被 Toggle 与 ToggleGroup 复用。
 * variant：default 无边框、outline 带描边；size 控制高度与左右内边距。
 */
const toggleVariants = cva(
    'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors hover:bg-muted hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 data-[state=on]:bg-accent data-[state=on]:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
    {
        variants: {
            variant: {
                default: 'bg-transparent',
                outline: 'border border-input bg-transparent shadow-sm hover:bg-accent hover:text-accent-foreground',
            },
            size: {
                default: 'h-9 px-3',
                sm: 'h-8 px-2.5',
                lg: 'h-10 px-3.5',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'default',
        },
    }
)

/** 可按下/弹起的按钮；受控用 pressed + onPressedChange，选中态由 data-state=on 驱动。 */
function Toggle({
    className,
    variant,
    size,
    ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
    return <TogglePrimitive.Root data-slot="toggle" className={cn(toggleVariants({ variant, size, className }))} {...props} />
}

// Shadcn ToggleGroup 复用这里的标准变体。
// eslint-disable-next-line react-refresh/only-export-components
export { Toggle, toggleVariants }
