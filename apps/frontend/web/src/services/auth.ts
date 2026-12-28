import type { AuthCredentials, CurrentUserResponse, LoginResponse, LogoutResponse, RegisterResponse } from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

/** 以 POST + JSON 提交登录/注册凭据，两个接口只差目标路径，故抽成公共实现 */
const sendCredentials = <T>(path: string, credentials: AuthCredentials) =>
    apiRequest<T>(path, {
        method: 'POST',
        body: JSON.stringify(credentials),
    })

/** 登录（POST /auth/login），成功返回 access_token 与用户信息；令牌持久化由调用方处理 */
export const login = (credentials: AuthCredentials): Promise<LoginResponse> => sendCredentials<LoginResponse>('/auth/login', credentials)

/** 注册新用户（POST /user/register），成功后返回新用户信息，不会自动登录 */
export const register = (credentials: AuthCredentials): Promise<RegisterResponse> =>
    sendCredentials<RegisterResponse>('/user/register', credentials)

/** 获取当前登录用户（GET /currentUser），依赖请求头中的 Bearer Token，401 时底层会清理本地会话 */
export const currentUser = (): Promise<CurrentUserResponse> => apiRequest<CurrentUserResponse>('/currentUser')

/** 退出登录（POST /auth/logout）；服务端无状态，仅表示请求被接受，本地会话清理由调用方负责 */
export const logout = (): Promise<LogoutResponse> => apiRequest<LogoutResponse>('/auth/logout', { method: 'POST' })
