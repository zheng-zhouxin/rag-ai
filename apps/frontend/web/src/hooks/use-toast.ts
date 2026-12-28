import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'

import type { ToastActionElement, ToastProps } from '../components/ui/toast'

/** 同时最多显示几条提示，超出的会被新提示挤掉 */
const TOAST_LIMIT = 1
/** 关闭后延迟多久真正移除；取值接近无限，保证退出动画播完不被提前卸载 */
const TOAST_REMOVE_DELAY = 1_000_000

/** 提示的完整形态：在基础样式属性上补齐内容与操作按钮 */
type ToasterToast = ToastProps & {
    id: string
    title?: ReactNode
    description?: ReactNode
    action?: ToastActionElement
}

/** 提示状态机的动作集合，区分新增、局部更新、关闭与彻底移除 */
type Action =
    | { type: 'ADD_TOAST'; toast: ToasterToast }
    | { type: 'UPDATE_TOAST'; toast: Partial<ToasterToast> }
    | { type: 'DISMISS_TOAST'; toastId?: string }
    | { type: 'REMOVE_TOAST'; toastId?: string }

/** reducer 维护的唯一状态：当前展示中的提示列表 */
interface State {
    toasts: ToasterToast[]
}

// 记录每条提示的移除定时器，防止同一提示被重复排队
const toastTimeouts = new Map<string, ReturnType<typeof setTimeout>>()

/** 把提示加入延迟移除队列；已在队列中的直接忽略 */
function addToRemoveQueue(toastId: string) {
    if (toastTimeouts.has(toastId)) {
        return
    }

    const timeout = setTimeout(() => {
        toastTimeouts.delete(toastId)
        dispatch({ type: 'REMOVE_TOAST', toastId })
    }, TOAST_REMOVE_DELAY)

    toastTimeouts.set(toastId, timeout)
}

/** 纯函数状态机：所有对提示列表的改动都经由这里，便于保持状态可预测 */
function reducer(state: State, action: Action): State {
    switch (action.type) {
        case 'ADD_TOAST':
            // 新提示插到队首，并裁剪到数量上限
            return { ...state, toasts: [action.toast, ...state.toasts].slice(0, TOAST_LIMIT) }
        case 'UPDATE_TOAST':
            // 按 id 局部合并，只改传入的字段
            return { ...state, toasts: state.toasts.map(toast => (toast.id === action.toast.id ? { ...toast, ...action.toast } : toast)) }
        case 'DISMISS_TOAST': {
            const { toastId } = action
            // 未指定 id 表示关闭全部提示
            if (toastId) {
                addToRemoveQueue(toastId)
            } else {
                state.toasts.forEach(toast => addToRemoveQueue(toast.id))
            }
            return {
                ...state,
                toasts: state.toasts.map(toast => (toast.id === toastId || toastId === undefined ? { ...toast, open: false } : toast)),
            }
        }
        case 'REMOVE_TOAST':
            return {
                ...state,
                toasts: action.toastId === undefined ? [] : state.toasts.filter(toast => toast.id !== action.toastId),
            }
    }
}

// 已挂载的 useToast 订阅者，状态变化时逐个回调
const listeners: Array<(state: State) => void> = []
// 模块级快照：让后挂载的组件首次渲染就能拿到当前提示，无需等待订阅回调
let memoryState: State = { toasts: [] }
// 自增 id 计数器，超过安全整数后回绕复用
let count = 0

/** 唯一的状态写入口：更新内存快照并通知全部订阅者 */
function dispatch(action: Action) {
    memoryState = reducer(memoryState, action)
    listeners.forEach(listener => listener(memoryState))
}

/** 命令式弹出提示，返回句柄以便提前关闭或更新这条提示 */
function toast({ ...props }: Omit<ToasterToast, 'id'>) {
    count = (count + 1) % Number.MAX_SAFE_INTEGER
    const id = count.toString()

    const update = (nextProps: ToasterToast) => dispatch({ type: 'UPDATE_TOAST', toast: { ...nextProps, id } })
    const dismiss = () => dispatch({ type: 'DISMISS_TOAST', toastId: id })

    dispatch({
        type: 'ADD_TOAST',
        toast: {
            ...props,
            id,
            open: true,
            // 用户手动关闭时同步走关闭流程，保证列表状态一致
            onOpenChange: open => {
                if (!open) dismiss()
            },
        },
    })

    return { id, dismiss, update }
}

/** 订阅全局提示状态，返回当前列表以及 toast / dismiss 方法 */
function useToast() {
    const [state, setState] = useState<State>(memoryState)

    useEffect(() => {
        listeners.push(setState)
        // 卸载时取消订阅，避免已卸载组件的 setState 警告与内存泄漏
        return () => {
            const index = listeners.indexOf(setState)
            if (index > -1) {
                listeners.splice(index, 1)
            }
        }
    }, [])

    return {
        ...state,
        toast,
        // 传 id 只关闭指定提示，省略则关闭全部
        dismiss: (toastId?: string) => dispatch(toastId ? { type: 'DISMISS_TOAST', toastId } : { type: 'DISMISS_TOAST' }),
    }
}

export { toast, useToast }
