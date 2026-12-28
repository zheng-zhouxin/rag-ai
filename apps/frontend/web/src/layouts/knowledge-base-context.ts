import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { useOutletContext } from 'react-router-dom'

/**
 * 知识库路由的 Outlet 上下文结构。
 * 由 KnowledgeBaseLayout 注入，文档/切片/导入等子路由借此直接获取当前知识库，
 * 避免每个子页面重复请求同一份知识库基础信息。
 */
export type KnowledgeBaseOutletContext = {
    knowledgeBase: KnowledgeBase
}

/** 在知识库子路由内读取上述上下文；只能在 KnowledgeBaseLayout 渲染的 Outlet 里调用，否则取到 undefined */
export const useKnowledgeBaseContext = () => useOutletContext<KnowledgeBaseOutletContext>()
