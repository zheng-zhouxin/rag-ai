import * as SheetPrimitive from '@radix-ui/react-dialog'
import { Cross2Icon } from '@radix-ui/react-icons'
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '../../lib/utils'

/** 抽屉根组件，等价于 Radix Dialog.Root；受控用法传 open + onOpenChange。 */
const Sheet = SheetPrimitive.Root
/** 关闭抽屉的触发器，本身不渲染 DOM，通常配合 asChild 包裹自定义按钮。 */
const SheetClose = SheetPrimitive.Close
/** 把遮罩与面板传送到 body 末尾，避免被父级 overflow / transform 裁剪。 */
const SheetPortal = SheetPrimitive.Portal

/** 全屏半透明遮罩，借助 data-state 在打开/关闭时做透明度过渡。 */
const SheetOverlay = React.forwardRef<
    React.ElementRef<typeof SheetPrimitive.Overlay>,
    React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay>
>(({ className, ...props }, ref) => (
    <SheetPrimitive.Overlay
        ref={ref}
        className={cn(
            'fixed inset-0 z-50 bg-black/50 transition-opacity duration-200 data-[state=closed]:opacity-0 data-[state=open]:opacity-100',
            className
        )}
        {...props}
    />
))
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName

/**
 * 抽屉面板的变体样式。
 * side 决定面板贴边位置与滑入方向：top/bottom 为横向铺满，left/right 为纵向满高。
 */
const sheetVariants = cva('fixed z-50 bg-background shadow-lg transition-transform duration-200 ease-in-out', {
    variants: {
        side: {
            top: 'inset-x-0 top-0 border-b data-[state=closed]:-translate-y-full data-[state=open]:translate-y-0',
            bottom: 'inset-x-0 bottom-0 border-t data-[state=closed]:translate-y-full data-[state=open]:translate-y-0',
            left: 'inset-y-0 left-0 h-full border-r data-[state=closed]:-translate-x-full data-[state=open]:translate-x-0',
            right: 'inset-y-0 right-0 h-full border-l data-[state=closed]:translate-x-full data-[state=open]:translate-x-0',
        },
    },
    defaultVariants: {
        side: 'right',
    },
})

/** 抽屉内容属性：在 Radix Content 的 props 上补充 side 变体。 */
interface SheetContentProps extends React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>, VariantProps<typeof sheetVariants> {}

/** 抽屉内容面板，默认从右侧滑入，并内置右上角关闭按钮。 */
const SheetContent = React.forwardRef<React.ElementRef<typeof SheetPrimitive.Content>, SheetContentProps>(
    ({ side = 'right', className, children, ...props }, ref) => (
        <SheetPortal>
            <SheetOverlay />
            <SheetPrimitive.Content ref={ref} className={cn(sheetVariants({ side }), className)} {...props}>
                {/* 业务内容由使用者传入，关闭按钮固定在面板右上角 */}
                {children}
                <SheetPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 outline-none transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none">
                    <Cross2Icon className="size-4" />
                    <span className="sr-only">关闭</span>
                </SheetPrimitive.Close>
            </SheetPrimitive.Content>
        </SheetPortal>
    )
)
SheetContent.displayName = SheetPrimitive.Content.displayName

/** 抽屉标题，Radix 要求提供以保证无障碍可读性，视觉隐藏时加 sr-only。 */
const SheetTitle = React.forwardRef<
    React.ElementRef<typeof SheetPrimitive.Title>,
    React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
    <SheetPrimitive.Title ref={ref} className={cn('text-lg font-semibold text-foreground', className)} {...props} />
))
SheetTitle.displayName = SheetPrimitive.Title.displayName

/** 抽屉描述文本，与标题一样用于补充 aria-describedby 的无障碍信息。 */
const SheetDescription = React.forwardRef<
    React.ElementRef<typeof SheetPrimitive.Description>,
    React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
    <SheetPrimitive.Description ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
))
SheetDescription.displayName = SheetPrimitive.Description.displayName

export { Sheet, SheetClose, SheetContent, SheetDescription, SheetOverlay, SheetPortal, SheetTitle }
