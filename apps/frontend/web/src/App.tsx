import type { ReactElement } from 'react'
import { useMemo } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'

import { Toaster } from './components/ui/toaster'
import { WorkspaceLayout } from './layouts/WorkspaceLayout'
import { AuthPage } from './pages/auth/AuthPage'
import { ChunksPage } from './pages/chunks/ChunksPage'
import { DebugPage } from './pages/debug/DebugPage'
import { DocumentsPage } from './pages/documents/DocumentsPage'
import { KnowledgeBasesPage } from './pages/knowledge/KnowledgeBasesPage'
import { KnowledgeQaPage } from './pages/qa/KnowledgeQaPage'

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
                    element: <KnowledgeBasesPage />,
                },
                {
                    path: 'documents',
                    element: <DocumentsPage />,
                },
                {
                    path: 'chunks',
                    element: <ChunksPage />,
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
