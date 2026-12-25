import type {
    CreateKnowledgeBaseInput,
    DeleteKnowledgeBaseResponse,
    KnowledgeBaseListResponse,
    KnowledgeBaseResponse,
    UpdateKnowledgeBaseInput,
} from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

export const listKnowledgeBases = (): Promise<KnowledgeBaseListResponse> => apiRequest('/knowledge-bases')

export const getKnowledgeBase = (id: number): Promise<KnowledgeBaseResponse> => apiRequest(`/knowledge-bases/${id}`)

export const createKnowledgeBase = (input: CreateKnowledgeBaseInput): Promise<KnowledgeBaseResponse> =>
    apiRequest('/knowledge-bases', {
        method: 'POST',
        body: JSON.stringify(input),
    })

export const updateKnowledgeBase = (id: number, input: UpdateKnowledgeBaseInput): Promise<KnowledgeBaseResponse> =>
    apiRequest(`/knowledge-bases/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
    })

export const deleteKnowledgeBase = (id: number): Promise<DeleteKnowledgeBaseResponse> =>
    apiRequest(`/knowledge-bases/${id}`, { method: 'DELETE' })
