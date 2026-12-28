import type {
    AuthCredentials,
    CurrentUserResponse,
    EmailVerifyResponse,
    LoginResponse,
    LogoutResponse,
    RegisterCredentials,
    RegisterResponse,
} from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

/** 以 POST + JSON 提交登录/注册凭据，两个接口只差目标路径，故抽成公共实现 */
const sendCredentials = <T>(path: string, credentials: AuthCredentials | RegisterCredentials) =>
    apiRequest<T>(path, {
        method: 'POST',
        body: JSON.stringify(credentials),
    })

/** 登录（POST /auth/login），账号可填邮箱或用户名；令牌持久化由调用方处理 */
export const login = (credentials: AuthCredentials): Promise<LoginResponse> => sendCredentials<LoginResponse>('/auth/login', credentials)

/** 注册新用户（POST /user/register），成功后服务端会发送验证邮件，不会自动登录 */
export const register = (credentials: RegisterCredentials): Promise<RegisterResponse> =>
    sendCredentials<RegisterResponse>('/user/register', credentials)

/**
 * 邮箱验证（GET /auth/verify?token=），由验证页携带邮件中的令牌调用。
 * 令牌无效或过期时抛出 ApiRequestError，页面据 message 展示原因。
 */
export const verifyEmail = (token: string): Promise<EmailVerifyResponse> =>
    apiRequest<EmailVerifyResponse>(`/auth/verify?token=${encodeURIComponent(token)}`)

/** 获取当前登录用户（GET /currentUser），依赖请求头中的 Bearer Token，401 时底层会清理本地会话 */
export const currentUser = (): Promise<CurrentUserResponse> => apiRequest<CurrentUserResponse>('/currentUser')

/** 退出登录（POST /auth/logout）；服务端无状态，仅表示请求被接受，本地会话清理由调用方负责 */
export const logout = (): Promise<LogoutResponse> => apiRequest<LogoutResponse>('/auth/logout', { method: 'POST' })
