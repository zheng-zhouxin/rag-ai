import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

// 原样透出基础类型，调用方标注组件 props 时无需再依赖 clsx
export type { ClassValue }

/**
 * 拼接 className：clsx 处理条件与数组写法，twMerge 消解 Tailwind 类冲突（同一属性后者覆盖前者）。
 */
export function cn(...values: ClassValue[]) {
    return twMerge(clsx(values))
}
