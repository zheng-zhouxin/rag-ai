import type {
    ChunkListResponse,
    ChunkResponse,
    ChunkStrategy,
    DeleteChunkResponse,
    DeleteDocumentResponse,
    DocumentListResponse,
    DocumentResponse,
} from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

export const listDocuments = (knowledgeBaseId: number): Promise<DocumentListResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents`)

export const listChunks = (knowledgeBaseId: number): Promise<ChunkListResponse> => apiRequest(`/knowledge-bases/${knowledgeBaseId}/chunks`)

export const processDocument = (knowledgeBaseId: number, documentId: number): Promise<DocumentResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents/${documentId}/process`, { method: 'POST' })

export const vectorizeDocument = (knowledgeBaseId: number, documentId: number): Promise<DocumentResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents/${documentId}/vectorize`, { method: 'POST' })

export const deleteDocument = (knowledgeBaseId: number, documentId: number): Promise<DeleteDocumentResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents/${documentId}`, { method: 'DELETE' })

export const deleteChunk = (knowledgeBaseId: number, chunkId: number): Promise<DeleteChunkResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/chunks/${chunkId}`, { method: 'DELETE' })

export const updateChunkEnabled = (knowledgeBaseId: number, chunkId: number, enabled: boolean): Promise<ChunkResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/chunks/${chunkId}/enabled`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
    })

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
