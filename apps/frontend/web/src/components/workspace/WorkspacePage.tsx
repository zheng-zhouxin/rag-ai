import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'
import { Separator, SidebarTrigger } from '../ui'

type WorkspacePageProps = {
    /** 页面标题：纯字符串渲染为 h1，传入节点时原样渲染（面包屑、含统计的数字标题等场景） */
    title: ReactNode
    children: ReactNode
    /** 追加到内容区容器上，用于覆盖内边距或滚动行为（例如导入页需要锁定高度不滚动） */
    contentClassName?: string
}

/**
 * 工作台页面通用骨架：固定高度的页头（含移动端侧栏开关）+ 可纵向滚动的正文区。
 * 布局层与业务组件统一复用，保证各页面头部尺寸、内边距和滚动区域一致。
 */
export function WorkspacePage({ title, children, contentClassName }: WorkspacePageProps) {
    return (
        <>
            {/* 页头：侧栏折叠按钮 + 竖线分隔 + 页面标题 */}
            <header className="flex h-16 shrink-0 items-center gap-2 border-b border-zinc-100 px-6">
                <SidebarTrigger />
                <Separator orientation="vertical" className="mx-1 h-4" />
                {typeof title === 'string' ? <h1 className="text-base font-medium text-zinc-500">{title}</h1> : title}
            </header>
            {/* 正文区：min-h-0 配合父级 flex 高度约束，使内部长列表在此容器内滚动而非撑高页面 */}
            <div className={cn('min-h-0 flex-1 overflow-y-auto p-4 sm:p-6', contentClassName)}>{children}</div>
        </>
    )
}
