import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '../../lib/utils'

/**
 * 徽标样式变体：
 * - default：主色实心，用于强调主状态；
 * - secondary：次级灰底，用于一般标记；
 * - destructive：危险色，用于错误 / 删除类提示；
 * - outline：仅描边，用于弱化的分类标签。
 * [a&] 前缀让徽标以链接形式渲染时也具备悬停反馈。
 */
const badgeVariants = cva(
    'inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:pointer-events-none [&>svg]:size-3',
    {
        variants: {
            variant: {
                default: 'border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary/90',
                secondary: 'border-transparent bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90',
                destructive: 'border-transparent bg-destructive text-destructive-foreground [a&]:hover:bg-destructive/90',
                outline: 'text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    }
)

type BadgeProps = React.ComponentProps<'span'> &
    VariantProps<typeof badgeVariants> & {
        asChild?: boolean
    }

/**
 * 小型状态标记。默认渲染为 span；传入 asChild 时把样式合并到子节点
 * （例如让它成为可点击的链接），此时由子节点决定标签语义。
 */
function Badge({ className, variant, asChild = false, ...props }: BadgeProps) {
    // asChild 走 Slot 透传 class，避免额外包一层 dom 节点
    const Comp = asChild ? Slot : 'span'

    return <Comp className={cn(badgeVariants({ variant }), className)} {...props} />
}

// Shadcn 组件同时导出变体，便于链接等组件复用相同样式。
// eslint-disable-next-line react-refresh/only-export-components
export { Badge, badgeVariants }
