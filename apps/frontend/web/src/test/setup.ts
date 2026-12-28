/**
 * Vitest 全局初始化脚本，由 vite.config.ts 的 test.setupFiles 在每条测试用例前加载。
 * 职责是给 jsdom 补齐它缺失的浏览器 API，并注入断言扩展，让组件可以在测试中正常挂载。
 */
import '@testing-library/jest-dom/vitest'

import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom 未实现 ResizeObserver，而自适应布局组件会在挂载时实例化它；用空实现占位即可避免渲染期抛错。
class ResizeObserverMock {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
}

// 写入全局作用域，使被测组件的 new ResizeObserver(...) 直接命中上面的 stub。
vi.stubGlobal('ResizeObserver', ResizeObserverMock)

// jsdom 同样没有 scrollIntoView；消息列表自动滚动到底部时会调用它，因此补一个 no-op。
Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
})

// jsdom 的 canvas 不提供 2D 绘图上下文；这里返回只覆盖绘制流程所用方法的空对象，避免可视化组件报错。
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: vi.fn(() => ({
        beginPath: vi.fn(),
        clearRect: vi.fn(),
        lineTo: vi.fn(),
        moveTo: vi.fn(),
        stroke: vi.fn(),
    })),
})

// 每条用例结束后卸载已渲染的 React 树，防止残留 DOM 干扰下一条用例的查询结果。
afterEach(() => {
    cleanup()
})
