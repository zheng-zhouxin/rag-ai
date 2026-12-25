import { Database, FileText, Layers3, SearchCode } from 'lucide-react'
import type { ReactElement } from 'react'
import { useMemo } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'

import { Toaster } from './components/ui/toaster'
import { WorkspaceLayout } from './layouts/WorkspaceLayout'
import { AuthPage } from './pages/auth/AuthPage'
import { PlaceholderPage } from './pages/placeholder/PlaceholderPage'

function AuthRoute({ children }: { children: ReactElement }) {
    if (!localStorage.getItem('token')) {
        const redirect = `${window.location.pathname}${window.location.search}`
        return <Navigate to={`/account/login?redirect=${encodeURIComponent(redirect)}`} replace />
    }

    return children
}

function createRouter() {
    return createBrowserRouter([
        {
            path: '/account/login',
            element: <AuthPage />,
        },
        {
            path: '/',
            element: (
                <AuthRoute>
                    <WorkspaceLayout />
                </AuthRoute>
            ),
            children: [
                {
                    index: true,
                    element: <Navigate to="/knowledge-bases" replace />,
                },
                {
                    path: 'knowledge-bases',
                    element: (
                        <PlaceholderPage title="知识库" emptyTitle="暂无知识库" description="知识库内容会显示在这里。" icon={Database} />
                    ),
                },
                {
                    path: 'documents',
                    element: (
                        <PlaceholderPage
                            title="文档管理"
                            emptyTitle="暂无文档"
                            description="知识库中的文档会显示在这里。"
                            icon={FileText}
                        />
                    ),
                },
                {
                    path: 'chunks',
                    element: (
                        <PlaceholderPage
                            title="切片管理"
                            emptyTitle="暂无切片"
                            description="文档解析后的切片会显示在这里。"
                            icon={Layers3}
                        />
                    ),
                },
                {
                    path: 'debug',
                    element: (
                        <PlaceholderPage
                            title="检索调试"
                            emptyTitle="暂无调试内容"
                            description="检索调试结果会显示在这里。"
                            icon={SearchCode}
                        />
                    ),
                },
            ],
        },
        {
            path: '*',
            element: <Navigate to="/knowledge-bases" replace />,
        },
    ])
}

export function App() {
    const router = useMemo(() => createRouter(), [])
    return (
        <>
            <Toaster />
            <RouterProvider router={router} />
        </>
    )
}
