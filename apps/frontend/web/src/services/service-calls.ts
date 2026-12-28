import type {
    ApiKeyResponse,
    CreateApiKeyInput,
    CreateServiceCallInput,
    ServiceCallListResponse,
    ServiceCallResponse,
    ServiceCapability,
} from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

/** 按能力类型查询服务调用列表（GET /service-calls?capability=...），capability 需 URL 编码后作为查询参数 */
export const listServiceCalls = (capability: ServiceCapability): Promise<ServiceCallListResponse> =>
    apiRequest(`/service-calls?capability=${encodeURIComponent(capability)}`)

/** 创建服务调用（POST /service-calls），config 为固定的检索配置（即去掉 query 的检索参数） */
export const createServiceCall = (input: CreateServiceCallInput): Promise<ServiceCallResponse> =>
    apiRequest('/service-calls', {
        method: 'POST',
        body: JSON.stringify(input),
    })

/** 为指定服务签发 API Key（POST /service-calls/:serviceCallId/api-keys），密钥明文由服务端生成并在响应中返回一次 */
export const createServiceApiKey = (serviceCallId: string, input: CreateApiKeyInput): Promise<ApiKeyResponse> =>
    apiRequest(`/service-calls/${serviceCallId}/api-keys`, {
        method: 'POST',
        body: JSON.stringify(input),
    })
