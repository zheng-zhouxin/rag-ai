import * as ToggleGroupPrimitive from '@radix-ui/react-toggle-group'
import type { VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '../../lib/utils'
import { toggleVariants } from './toggle'

/** 把 ToggleGroup 的 variant / size 下发给组内 ToggleGroupItem，避免逐项重复传参。 */
const ToggleGroupContext = React.createContext<VariantProps<typeof toggleVariants>>({
    size: 'default',
    variant: 'default',
})

/**
 * 切换按钮组，type 决定单选（single）还是多选（multiple）。
 * 点击选中项可取消选中，因此默认不需要额外的受控逻辑。
 */
function ToggleGroup({
    className,
    variant,
    size,
    children,
    ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & VariantProps<typeof toggleVariants>) {
    return (
        <ToggleGroupPrimitive.Root data-slot="toggle-group" className={cn('flex w-fit items-center rounded-md', className)} {...props}>
            <ToggleGroupContext.Provider value={{ variant, size }}>{children}</ToggleGroupContext.Provider>
        </ToggleGroupPrimitive.Root>
    )
}

/** 组内单个按钮，视觉上首尾各自圆角、中间相邻拼接成一条，故去掉圆角与左侧边框。 */
function ToggleGroupItem({
    className,
    children,
    variant,
    size,
    ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> & VariantProps<typeof toggleVariants>) {
    // 样式以组上下发的为准，子项自身的 variant / size 仅在上下文缺省时兜底
    const context = React.useContext(ToggleGroupContext)

    return (
        <ToggleGroupPrimitive.Item
            data-slot="toggle-group-item"
            className={cn(
                toggleVariants({ variant: context.variant ?? variant, size: context.size ?? size }),
                'rounded-none border-l-0 first:rounded-l-md first:border-l last:rounded-r-md',
                className
            )}
            {...props}
        >
            {children}
        </ToggleGroupPrimitive.Item>
    )
}

export { ToggleGroup, ToggleGroupItem }
