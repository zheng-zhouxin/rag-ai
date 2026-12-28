import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { Button } from '../../components/ui'
import { ApiRequestError } from '../../services/api'
import { verifyEmail } from '../../services/auth'

/** 验证页的三种状态：请求中、成功、失败 */
type VerifyStatus = 'loading' | 'success' | 'error'

/**
 * 邮箱验证页：读取邮件链接中的 token 并调用后端完成验证。
 * 无 token 时不上发请求，直接进入失败态，避免无意义的接口调用。
 */
export function VerifyEmailPage() {
    const [searchParams] = useSearchParams()
    const token = searchParams.get('token')
    const navigate = useNavigate()
    // 初始状态由是否带 token 决定，避免在 effect 里同步改写 state
    const [status, setStatus] = useState<VerifyStatus>(token ? 'loading' : 'error')
    const [message, setMessage] = useState(token ? '' : '验证链接缺少令牌，请重新打开邮件中的链接')

    useEffect(() => {
        if (!token) return

        // 组件卸载后不再更新状态，避免开发期 StrictMode 双执行带来的无效渲染
        let active = true
        verifyEmail(token)
            .then(response => {
                if (!active) return
                setStatus('success')
                setMessage(response.data.message)
            })
            .catch((error: unknown) => {
                if (!active) return
                setStatus('error')
                setMessage(error instanceof ApiRequestError ? error.message : '验证失败，请稍后重试')
            })

        return () => {
            active = false
        }
    }, [token])

    return (
        <div className="flex min-h-screen items-center justify-center bg-muted">
            <div className="w-full max-w-md rounded-lg border bg-background p-8 text-center shadow-lg">
                <div className="mb-6 flex justify-center">
                    {status === 'loading' && (
                        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100">
                            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                        </span>
                    )}
                    {status === 'success' && (
                        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                            <CheckCircle2 className="h-8 w-8 text-green-600" />
                        </span>
                    )}
                    {status === 'error' && (
                        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
                            <XCircle className="h-8 w-8 text-red-600" />
                        </span>
                    )}
                </div>

                <h1 className="mb-2 text-2xl font-bold">
                    {status === 'loading' ? '正在验证...' : status === 'success' ? '验证成功' : '验证失败'}
                </h1>
                <p className="mb-6 text-sm text-muted-foreground">
                    {message || (status === 'loading' ? '请稍候，正在验证您的邮箱...' : '')}
                </p>

                {/* 验证结束后引导用户回到登录页，验证中不展示按钮避免中途离开 */}
                {status !== 'loading' && (
                    <Button className="w-full" onClick={() => navigate('/account/login', { replace: true })}>
                        {status === 'success' ? '前往登录' : '返回登录页'}
                    </Button>
                )}
            </div>
        </div>
    )
}
