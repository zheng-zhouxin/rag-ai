import { Slot } from '@radix-ui/react-slot'
import * as React from 'react'

import { cn } from '../../lib/utils'

/** 面包屑根节点：输出带 aria-label="breadcrumb" 的 nav 语义容器。 */
function Breadcrumb(props: React.ComponentProps<'nav'>) {
    return <nav aria-label="breadcrumb" data-slot="breadcrumb" {...props} />
}

/** 面包屑列表容器：横向排列各项与分隔符，宽度不足时自动换行。 */
function BreadcrumbList({ className, ...props }: React.ComponentProps<'ol'>) {
    return (
        <ol
            data-slot="breadcrumb-list"
            className={cn('flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground', className)}
            {...props}
        />
    )
}

/** 单个面包屑项：一般容纳一个层级文字或链接，后跟 BreadcrumbSeparator。 */
function BreadcrumbItem({ className, ...props }: React.ComponentProps<'li'>) {
    return <li data-slot="breadcrumb-item" className={cn('inline-flex min-w-0 items-center gap-1.5', className)} {...props} />
}

/** 可跳转的上级层级。asChild 为 true 时可用路由 Link 等组件替换默认 <a>，避免链接嵌套。 */
function BreadcrumbLink({ asChild, className, ...props }: React.ComponentProps<'a'> & { asChild?: boolean }) {
    // 走 Slot 复用时把样式合并到子节点，不再额外包一层 <a>
    const Comp = asChild ? Slot : 'a'

    return <Comp data-slot="breadcrumb-link" className={cn('transition-colors hover:text-foreground', className)} {...props} />
}

// 当前页不可点击，但保留 link 角色与 aria-current，便于屏幕阅读器定位所在层级
function BreadcrumbPage({ className, ...props }: React.ComponentProps<'span'>) {
    return (
        <span
            data-slot="breadcrumb-page"
            role="link"
            aria-disabled="true"
            aria-current="page"
            className={cn('truncate font-medium text-foreground', className)}
            {...props}
        />
    )
}

/** 层级间分隔符：默认斜杠，可传入图标等自定义内容；纯装饰，对屏幕阅读器隐藏。 */
function BreadcrumbSeparator({ children = '/', className, ...props }: React.ComponentProps<'li'>) {
    return (
        <li
            data-slot="breadcrumb-separator"
            role="presentation"
            aria-hidden="true"
            className={cn('text-muted-foreground/60', className)}
            {...props}
        >
            {children}
        </li>
    )
}

export { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator }
