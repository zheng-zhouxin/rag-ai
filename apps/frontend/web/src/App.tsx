import type { ReactElement } from 'react'
import { useMemo } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'

import { Toaster } from './components/ui/toaster'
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
            path: '/knowledge-bases',
            element: (
                <AuthRoute>
                    <PlaceholderPage />
                </AuthRoute>
            ),
        },
        {
            path: '/',
            element: <Navigate to="/knowledge-bases" replace />,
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
