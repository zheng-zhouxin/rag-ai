import * as AvatarPrimitive from '@radix-ui/react-avatar'
import * as React from 'react'

import { cn } from '../../lib/utils'

/**
 * 头像根容器：默认 40px（size-10）圆形裁切区域，尺寸与圆角可通过 className 覆盖。
 * 需与 AvatarImage、AvatarFallback 组合使用，由 Radix 内部维护图片加载状态。
 */
const Avatar = React.forwardRef<React.ElementRef<typeof AvatarPrimitive.Root>, React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>>(
    ({ className, ...props }, ref) => (
        <AvatarPrimitive.Root
            ref={ref}
            className={cn('relative flex size-10 shrink-0 overflow-hidden rounded-full', className)}
            {...props}
        />
    )
)
Avatar.displayName = AvatarPrimitive.Root.displayName

/** 头像图片：加载中或加载失败时 Radix 会卸载该节点，改由 AvatarFallback 兜底展示。 */
const AvatarImage = React.forwardRef<
    React.ElementRef<typeof AvatarPrimitive.Image>,
    React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Image>
>(({ className, ...props }, ref) => <AvatarPrimitive.Image ref={ref} className={cn('aspect-square size-full', className)} {...props} />)
AvatarImage.displayName = AvatarPrimitive.Image.displayName

/** 头像兜底内容：图片不可用时显示文字缩写或图标，默认使用 bg-muted 作为背景。 */
const AvatarFallback = React.forwardRef<
    React.ElementRef<typeof AvatarPrimitive.Fallback>,
    React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Fallback>
>(({ className, ...props }, ref) => (
    <AvatarPrimitive.Fallback
        ref={ref}
        className={cn('flex size-full items-center justify-center rounded-full bg-muted', className)}
        {...props}
    />
))
AvatarFallback.displayName = AvatarPrimitive.Fallback.displayName

export { Avatar, AvatarFallback, AvatarImage }
