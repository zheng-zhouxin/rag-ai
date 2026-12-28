import type { AuthUser } from '@zzx-rag-ai/contracts'

/** localStorage 中存放鉴权 token 的键名 */
const TOKEN_KEY = 'token'
/** localStorage 中存放当前登录用户名的键名 */
const USERNAME_KEY = 'username'

/** 登录态变更事件：登录/登出后派发，路由守卫与布局组件据此刷新 */
export const AUTH_SESSION_CHANGED_EVENT = 'auth-session-changed'

/** 读取本地 token；未登录或已被清理时返回 null */
export function getAuthToken(): string | null {
    return localStorage.getItem(TOKEN_KEY)
}

/** 读取本地缓存的用户名，用于按用户隔离本地偏好数据 */
export function getStoredUsername(): string | null {
    return localStorage.getItem(USERNAME_KEY)
}

/** 登录成功后落盘 token 与用户名，并广播事件通知订阅方 */
export function saveAuthSession(token: string, user: AuthUser): void {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USERNAME_KEY, user.username)
    window.dispatchEvent(new Event(AUTH_SESSION_CHANGED_EVENT))
}

/** 退出登录或 token 失效时清空凭证，并广播事件让界面回到未登录态 */
export function clearAuthSession(): void {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USERNAME_KEY)
    window.dispatchEvent(new Event(AUTH_SESSION_CHANGED_EVENT))
}
