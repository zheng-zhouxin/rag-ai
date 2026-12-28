import * as React from 'react'

import { cn } from '../../lib/utils'

/** 表格根容器，外层包一层可横向滚动的 div，窄屏下不会撑破布局。 */
function Table({ className, ...props }: React.ComponentProps<'table'>) {
    return (
        <div data-slot="table-container" className="relative w-full overflow-x-auto">
            {/* 表格本体铺满容器宽度，caption 默认显示在表格下方 */}
            <table data-slot="table" className={cn('w-full caption-bottom text-sm', className)} {...props} />
        </div>
    )
}

/** 表头区域，自动为表头行补下边框。 */
function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
    return <thead data-slot="table-header" className={cn('[&_tr]:border-b', className)} {...props} />
}

/** 表体区域，去掉最后一行的下边框，避免与外层边框重叠。 */
function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
    return <tbody data-slot="table-body" className={cn('[&_tr:last-child]:border-0', className)} {...props} />
}

/** 表尾汇总区域，使用浅灰底色与加粗字重区分。 */
function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
    return (
        <tfoot data-slot="table-footer" className={cn('border-t bg-muted/50 font-medium [&>tr]:last:border-b-0', className)} {...props} />
    )
}

/** 表格行，悬停高亮；带 data-state="selected" 时显示选中态底色。 */
function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
    return (
        <tr
            data-slot="table-row"
            className={cn('border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted', className)}
            {...props}
        />
    )
}

/** 表头单元格，弱化文字颜色并禁止换行。 */
function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
    return (
        <th
            data-slot="table-head"
            className={cn('h-10 px-4 text-left align-middle font-medium whitespace-nowrap text-muted-foreground', className)}
            {...props}
        />
    )
}

/** 数据单元格，默认垂直居中且不换行。 */
function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
    return <td data-slot="table-cell" className={cn('p-4 align-middle whitespace-nowrap', className)} {...props} />
}

/** 表格标题 / 说明文字，配合 Table 的 caption-bottom 显示在底部。 */
function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
    return <caption data-slot="table-caption" className={cn('mt-4 text-sm text-muted-foreground', className)} {...props} />
}

export { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow }
