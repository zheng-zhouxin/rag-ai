import { useToast } from '../../hooks/use-toast'
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from './toast'

/**
 * 全局消息出口：渲染 useToast 队列中的全部 Toast，并按创建顺序堆叠。
 * 应用根节点挂载一次即可，业务侧通过 useToast().toast() 触发。
 */
export function Toaster() {
    const { toasts } = useToast()

    return (
        <ToastProvider>
            {toasts.map(({ id, title, description, action, ...props }) => (
                <Toast key={id} {...props}>
                    {/* 标题与描述放在同一网格内，保证行间距紧凑 */}
                    <div className="grid gap-1">
                        {title && <ToastTitle>{title}</ToastTitle>}
                        {description && <ToastDescription>{description}</ToastDescription>}
                    </div>
                    {/* action 为可选的交互操作区，一般放置「撤销」「查看」之类的按钮 */}
                    {action}
                    <ToastClose />
                </Toast>
            ))}
            <ToastViewport />
        </ToastProvider>
    )
}
