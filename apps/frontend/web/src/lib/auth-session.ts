import type { AuthUser } from '@zzx-rag-ai/contracts'

const TOKEN_KEY = 'token'
const USERNAME_KEY = 'username'

export const AUTH_SESSION_CHANGED_EVENT = 'auth-session-changed'

export function getAuthToken(): string | null {
    return localStorage.getItem(TOKEN_KEY)
}

export function getStoredUsername(): string | null {
    return localStorage.getItem(USERNAME_KEY)
}

export function saveAuthSession(token: string, user: AuthUser): void {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USERNAME_KEY, user.username)
    window.dispatchEvent(new Event(AUTH_SESSION_CHANGED_EVENT))
}

export function clearAuthSession(): void {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USERNAME_KEY)
    window.dispatchEvent(new Event(AUTH_SESSION_CHANGED_EVENT))
}
