import type { ApiErrorResponse } from '@zzx-rag-ai/contracts'

import { clearAuthSession, getAuthToken } from '../lib/auth-session'

/** 后端返回非 2xx 时抛出的统一错误：message 为可直接展示的提示文案，status 保留 HTTP 状态码便于上层分支处理 */
export class ApiRequestError extends Error {
    constructor(
        message: string,
        readonly status: number
    ) {
        super(message)
        this.name = 'ApiRequestError'
    }
}

/** 构造本次请求的头：始终声明接受 JSON，按需补齐 Content-Type，本地存在 Token 时附加 Bearer 认证头 */
const createHeaders = (init: RequestInit) => {
    const headers = new Headers(init.headers)
    const token = getAuthToken()

    headers.set('Accept', 'application/json')
    // 有请求体且不是 FormData 时才补 JSON 头；FormData 需由浏览器自动生成带 boundary 的 Content-Type
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
    }
    if (token) {
        headers.set('Authorization', `Bearer ${token}`)
    }
    return headers
}

/** 统一错误出口：401 表示登录态失效，先清理本地会话；返回 never 让调用处无需再写 return */
const throwRequestError = (response: Response, payload: ApiErrorResponse | null): never => {
    if (response.status === 401) {
        clearAuthSession()
    }

    // 参数校验失败时 message 为字符串数组，这里只取第一条作为展示文案
    const message = Array.isArray(payload?.message) ? payload.message[0] : payload?.message
    throw new ApiRequestError(message || '请求失败，请稍后重试', response.status)
}

/**
 * 发送普通请求并解析 JSON 响应体，是所有业务接口的底层入口。
 * path 会自动拼接 `/api` 前缀，开发环境由 Vite 代理转发到后端。
 * @param path 接口相对路径，如 `/knowledge-bases`
 * @param init fetch 配置，未指定 method 时按 GET 处理
 * @returns 响应体，成功时为 `ApiSuccess<T>` 结构
 * @throws ApiRequestError 响应状态非 2xx 时抛出
 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = createHeaders(init)

    const response = await fetch(`/api${path}`, { ...init, headers })
    // 响应体可能不是合法 JSON（如 204 空响应），解析失败时降级为 null
    const payload = (await response.json().catch(() => null)) as ApiErrorResponse | T | null

    if (!response.ok) {
        throwRequestError(response, payload as ApiErrorResponse | null)
    }

    return payload as T
}

/**
 * 发送流式请求（SSE），成功时把原始 Response 交给调用方自行读取 `body`。
 * @param path 接口相对路径，如 `/knowledge-qa/chat/stream`
 * @param init fetch 配置，可通过 `signal` 中途取消请求
 * @returns 状态码正常的原始响应对象
 * @throws ApiRequestError 响应状态非 2xx 时抛出
 */
export async function apiStream(path: string, init: RequestInit = {}): Promise<Response> {
    const response = await fetch(`/api${path}`, { ...init, headers: createHeaders(init) })
    if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as ApiErrorResponse | null
        throwRequestError(response, payload)
    }
    return response
}
