import type { LucideIcon } from 'lucide-react'

import { Separator, SidebarTrigger } from '../../components/ui'

type PlaceholderPageProps = {
    title: string
    emptyTitle: string
    description: string
    icon: LucideIcon
}

export function PlaceholderPage({ title, emptyTitle, description, icon: Icon }: PlaceholderPageProps) {
    return (
        <>
            <header className="flex h-16 shrink-0 items-center gap-2 border-b border-zinc-100 px-6">
                <SidebarTrigger />
                <Separator orientation="vertical" className="mx-1 h-4" />
                <h1 className="text-base font-medium text-zinc-500">{title}</h1>
            </header>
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
