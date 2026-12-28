import * as React from 'react'

import { cn } from '../../lib/utils'

/** 卡片容器：纵向布局，默认带边框、圆角与轻微阴影，各区块间距由 gap-6 统一控制。 */
function Card({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card"
            className={cn('flex flex-col gap-6 rounded-lg border bg-card py-6 text-card-foreground shadow-sm', className)}
            {...props}
        />
    )
}

/** 卡片头部：两行网格（标题行 + 描述行），配合 items-start 便于在右侧追加操作区时顶端对齐。 */
function CardHeader({ className, ...props }: React.ComponentProps<'div'>) {
    return (
        <div
            data-slot="card-header"
            className={cn('grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6', className)}
            {...props}
        />
    )
}

// 视觉上是标题，但渲染为 div；需要标题层级或 SEO 时请自行替换为 h2 / h3 等标签
function CardTitle({ className, ...props }: React.ComponentProps<'div'>) {
    return <div data-slot="card-title" className={cn('font-semibold leading-none', className)} {...props} />
}

/** 卡片说明文字：次要信息的弱化色文本。 */
function CardDescription({ className, ...props }: React.ComponentProps<'div'>) {
    return <div data-slot="card-description" className={cn('text-sm text-muted-foreground', className)} {...props} />
}

/** 卡片主体：只负责左右内边距，纵向间距沿用 Card 的 gap。 */
function CardContent({ className, ...props }: React.ComponentProps<'div'>) {
    return <div data-slot="card-content" className={cn('px-6', className)} {...props} />
}

/** 卡片底部：横向排列按钮等操作，需要右对齐时自行追加 justify-end。 */
function CardFooter({ className, ...props }: React.ComponentProps<'div'>) {
    return <div data-slot="card-footer" className={cn('flex items-center px-6', className)} {...props} />
}

export { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle }
