// 前端构建与测试的共用配置：开发期由 Vite dev server 提供代理，CI 中由 Vitest 复用同一份解析规则。
import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
    // react() 负责 JSX 转换与 Fast Refresh；tailwindcss() 是 v4 的官方插件，构建时直接生成样式，无需 PostCSS 链路。
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: {
            // 与 tsconfig 的 paths 保持一致，源码与测试都可用 @/xxx 指向 src，避免出现多段相对路径。
            '@': path.resolve(import.meta.dirname, 'src'),
        },
    },
    server: {
        proxy: {
            // 开发期把 /api 全部转发给本地后端，前端因此与生产环境一样使用同源相对路径请求。
            '/api': 'http://localhost:3000',
        },
    },
    test: {
        // 用 jsdom 提供浏览器 DOM，@testing-library/react 的渲染与事件派发依赖它。
        environment: 'jsdom',
        // 全局初始化脚本：补齐 ResizeObserver、canvas 等 jsdom 缺失的 API，并启用 jest-dom 断言。
        setupFiles: ['./src/test/setup.ts'],
    },
})
