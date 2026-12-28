import type { LucideIcon } from 'lucide-react'

import { Separator, SidebarTrigger } from '../../components/ui'

/**
 * 占位页的展示内容：页面标题、空态主标题、说明文案以及空态区域使用的图标组件。
 */
type PlaceholderPageProps = {
    title: string
    emptyTitle: string
    description: string
    icon: LucideIcon
}

/**
 * 通用占位页：用于尚未实现的功能入口，复用工作区的页头与居中空态排版。
 */
export function PlaceholderPage({ title, emptyTitle, description, icon: Icon }: PlaceholderPageProps) {
    return (
        <>
            {/* 与工作区一致的页头：侧边栏开关 + 分隔线 + 页面标题 */}
            <header className="flex h-16 shrink-0 items-center gap-2 border-b border-zinc-100 px-6">
                <SidebarTrigger />
                <Separator orientation="vertical" className="mx-1 h-4" />
                <h1 className="text-base font-medium text-zinc-500">{title}</h1>
            </header>
            {/* 居中空态：图标、空态标题与补充说明 */}
            <div className="grid min-h-0 flex-1 place-items-center px-6 py-10">
                <div className="max-w-sm text-center">
                    <div className="mx-auto grid size-10 place-items-center rounded-md bg-muted text-muted-foreground">
                        <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-sm font-semibold">{emptyTitle}</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
                </div>
            </div>
        </>
    )
}
