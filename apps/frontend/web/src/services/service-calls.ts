import type {
    ApiKeyResponse,
    CreateApiKeyInput,
    CreateServiceCallInput,
    ServiceCallListResponse,
    ServiceCallResponse,
    ServiceCapability,
} from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

export const listServiceCalls = (capability: ServiceCapability): Promise<ServiceCallListResponse> =>
    apiRequest(`/service-calls?capability=${encodeURIComponent(capability)}`)

export const createServiceCall = (input: CreateServiceCallInput): Promise<ServiceCallResponse> =>
    apiRequest('/service-calls', {
        method: 'POST',
        body: JSON.stringify(input),
    })

export const createServiceApiKey = (serviceCallId: string, input: CreateApiKeyInput): Promise<ApiKeyResponse> =>
    apiRequest(`/service-calls/${serviceCallId}/api-keys`, {
        method: 'POST',
        body: JSON.stringify(input),
    })
