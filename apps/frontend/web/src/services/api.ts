import type { ApiErrorResponse } from '@zzx-rag-ai/contracts'

import { clearAuthSession, getAuthToken } from '../lib/auth-session'

export class ApiRequestError extends Error {
    constructor(
        message: string,
        readonly status: number
    ) {
        super(message)
        this.name = 'ApiRequestError'
    }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers)
    const token = getAuthToken()

    headers.set('Accept', 'application/json')
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
    }
    if (token) {
        headers.set('Authorization', `Bearer ${token}`)
    }

    const response = await fetch(`/api${path}`, { ...init, headers })
    const payload = (await response.json().catch(() => null)) as ApiErrorResponse | T | null

    if (!response.ok) {
        if (response.status === 401) {
            clearAuthSession()
        }

        const errorPayload = payload as ApiErrorResponse | null
        const message = Array.isArray(errorPayload?.message) ? errorPayload.message[0] : errorPayload?.message
        throw new ApiRequestError(message || '请求失败，请稍后重试', response.status)
    }

    return payload as T
}
