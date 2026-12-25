import type { ReactNode } from 'react'

import { cn } from '../../lib/utils'
import { Separator, SidebarTrigger } from '../ui'

type WorkspacePageProps = {
    title: ReactNode
    children: ReactNode
    contentClassName?: string
}

export function WorkspacePage({ title, children, contentClassName }: WorkspacePageProps) {
    return (
        <>
            <header className="flex h-16 shrink-0 items-center gap-2 border-b border-zinc-100 px-6">
                <SidebarTrigger />
                <Separator orientation="vertical" className="mx-1 h-4" />
                {typeof title === 'string' ? <h1 className="text-base font-medium text-zinc-500">{title}</h1> : title}
            </header>
            <div className={cn('min-h-0 flex-1 overflow-y-auto p-4 sm:p-6', contentClassName)}>{children}</div>
        </>
    )
}
