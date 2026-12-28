import './styles.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './App'

/** 挂载点取自 index.html 中的 #root 容器 */
const rootElement = document.querySelector('#root')

// 缺少挂载点时直接抛错，避免 createRoot(null) 抛出难以定位的运行时异常
if (!rootElement) {
    throw new Error('未找到应用根节点')
}

// StrictMode 只在开发环境生效，用于暴露副作用清理不彻底等问题
createRoot(rootElement).render(
    <StrictMode>
        <App />
    </StrictMode>
)
