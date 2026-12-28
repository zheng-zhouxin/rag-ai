import type { ReactElement } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'

import { Toaster } from './components/ui/toaster'
import { KnowledgeBaseLayout } from './layouts/KnowledgeBaseLayout'
import { WorkspaceLayout } from './layouts/WorkspaceLayout'
import { AUTH_SESSION_CHANGED_EVENT, getAuthToken } from './lib/auth-session'
import { AuthPage } from './pages/auth/AuthPage'
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage'
import { ChunksPage } from './pages/chunks/ChunksPage'
import { DebugPage } from './pages/debug/DebugPage'
import { DocumentsPage } from './pages/documents/DocumentsPage'
import { UploadDocumentPage } from './pages/documents/UploadDocumentPage'
import { KnowledgeBasesPage } from './pages/knowledge/KnowledgeBasesPage'
import { KnowledgeQaPage } from './pages/qa/KnowledgeQaPage'

/** 登录守卫：无 token 时重定向到登录页并带上回跳地址，已登录则直接渲染子节点 */
function AuthRoute({ children }: { children: ReactElement }) {
    // 以函数形式传入，仅在首次渲染时读取一次 localStorage
    const [token, setToken] = useState(getAuthToken)

    useEffect(() => {
        // 订阅登录/登出事件，保证当前页面内 token 变化后守卫立即重新判定
        const updateToken = () => setToken(getAuthToken())
        window.addEventListener(AUTH_SESSION_CHANGED_EVENT, updateToken)
        return () => window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, updateToken)
    }, [])

    if (!token) {
        // 记录完整路径（含查询串），登录成功后可回到原页面
        const redirect = `${window.location.pathname}${window.location.search}`
        return <Navigate to={`/account/login?redirect=${encodeURIComponent(redirect)}`} replace />
    }

    return children
}

/** 构建路由表：登录页独立成页，其余业务页面挂在 WorkspaceLayout 下，知识库内页再嵌一层布局 */
function createRouter() {
    return createBrowserRouter([
        {
            path: '/account/login',
            element: <AuthPage />,
        },
        {
            // 邮箱验证页：由邮件链接携带 token 进入，验证结果就地展示，无需登录
            path: '/account/verify',
            element: <VerifyEmailPage />,
        },
        {
            path: '/',
            element: (
                <AuthRoute>
                    {/* 工作区布局自带侧边栏与顶部栏，需登录后才能进入 */}
                    <WorkspaceLayout />
                </AuthRoute>
            ),
            children: [
                {
                    index: true,
                    // 首页统一落到知识库列表，避免根路径出现空白页
                    element: <Navigate to="/knowledge-bases" replace />,
                },
                {
                    path: 'knowledge-bases',
                    element: <KnowledgeBasesPage />,
                },
                {
                    // 知识库详情用嵌套路由承载文档与切片两个子页面，布局随 knowledgeBaseId 切换
                    path: 'knowledge-bases/:knowledgeBaseId',
                    element: <KnowledgeBaseLayout />,
                    children: [
                        {
                            index: true,
                            // 进入某个知识库时默认展示文档列表
                            element: <Navigate to="documents" replace />,
                        },
                        {
                            path: 'documents',
                            element: <DocumentsPage />,
                        },
                        {
                            path: 'documents/upload',
                            element: <UploadDocumentPage />,
                        },
                        {
                            path: 'chunks',
                            element: <ChunksPage />,
                        },
                    ],
                },
                {
                    // 这两个路径没有知识库上下文，属于旧链接兜底，统一退回列表页
                    path: 'documents',
                    element: <Navigate to="/knowledge-bases" replace />,
                },
                {
                    path: 'chunks',
                    element: <Navigate to="/knowledge-bases" replace />,
                },
                {
                    path: 'debug',
                    element: <DebugPage />,
                },
                {
                    path: 'qa',
                    element: <KnowledgeQaPage />,
                },
            ],
        },
        {
            // 未匹配的路径一律回到知识库列表
            path: '*',
            element: <Navigate to="/knowledge-bases" replace />,
        },
    ])
}

/** 应用根组件：挂载全局 Toast 容器与路由 */
export function App() {
    // 路由实例只创建一次，重渲染时复用，避免路由内部状态被重置
    const router = useMemo(() => createRouter(), [])
    return (
        <>
            <Toaster />
            <RouterProvider router={router} />
        </>
    )
}
