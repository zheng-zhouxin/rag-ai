import type { ReactElement } from 'react'
import { useEffect, useMemo, useState } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'

import { Toaster } from './components/ui/toaster'
import { KnowledgeBaseLayout } from './layouts/KnowledgeBaseLayout'
import { WorkspaceLayout } from './layouts/WorkspaceLayout'
import { AUTH_SESSION_CHANGED_EVENT, getAuthToken } from './lib/auth-session'
import { AuthPage } from './pages/auth/AuthPage'
import { ChunksPage } from './pages/chunks/ChunksPage'
import { DebugPage } from './pages/debug/DebugPage'
import { DocumentsPage } from './pages/documents/DocumentsPage'
import { UploadDocumentPage } from './pages/documents/UploadDocumentPage'
import { KnowledgeBasesPage } from './pages/knowledge/KnowledgeBasesPage'
import { KnowledgeQaPage } from './pages/qa/KnowledgeQaPage'

function AuthRoute({ children }: { children: ReactElement }) {
    const [token, setToken] = useState(getAuthToken)

    useEffect(() => {
        const updateToken = () => setToken(getAuthToken())
        window.addEventListener(AUTH_SESSION_CHANGED_EVENT, updateToken)
        return () => window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, updateToken)
    }, [])

    if (!token) {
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
                    path: 'knowledge-bases/:knowledgeBaseId',
                    element: <KnowledgeBaseLayout />,
                    children: [
                        {
                            index: true,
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
