import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import * as React from 'react'

import { cn } from '../../lib/utils'

/** 提示气泡的全局上下文，通常在应用根部包一层以统一设置延迟等参数。 */
const TooltipProvider = TooltipPrimitive.Provider
/** 提示根组件，内部维护显示状态；受控用 open + onOpenChange。 */
const Tooltip = TooltipPrimitive.Root
/** 触发元素，配合 asChild 让子元素直接成为触发器。 */
const TooltipTrigger = TooltipPrimitive.Trigger

/** 提示内容，默认挂到 Portal 且与触发元素间隔 4px，可通过 side / align 调整方位。 */
const TooltipContent = React.forwardRef<
    React.ElementRef<typeof TooltipPrimitive.Content>,
    React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
    <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
            ref={ref}
            sideOffset={sideOffset}
            className={cn('z-50 overflow-hidden rounded-md bg-primary px-3 py-1.5 text-xs text-primary-foreground shadow-md', className)}
            {...props}
        />
    </TooltipPrimitive.Portal>
))
TooltipContent.displayName = TooltipPrimitive.Content.displayName

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
