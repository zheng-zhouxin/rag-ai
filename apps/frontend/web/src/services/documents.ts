import type { ChunkListResponse, ChunkStrategy, DocumentListResponse, DocumentResponse } from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

export const listDocuments = (knowledgeBaseId: number): Promise<DocumentListResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents`)

export const listChunks = (knowledgeBaseId: number): Promise<ChunkListResponse> => apiRequest(`/knowledge-bases/${knowledgeBaseId}/chunks`)

export const uploadDocument = (
    knowledgeBaseId: number,
    file: File,
    options: { strategy: ChunkStrategy; chunkSize: number; chunkOverlap: number }
): Promise<DocumentResponse> => {
    const body = new FormData()
    body.append('file', file)
    body.append('strategy', options.strategy)
    body.append('chunkSize', String(options.chunkSize))
    body.append('chunkOverlap', String(options.chunkOverlap))

    return apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents`, {
        method: 'POST',
        body,
    })
}
