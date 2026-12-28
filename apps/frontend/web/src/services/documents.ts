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

/** 查询知识库下的全部文档（GET /knowledge-bases/:knowledgeBaseId/documents），含处理状态与切片数量 */
export const listDocuments = (knowledgeBaseId: number): Promise<DocumentListResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents`)

/** 查询知识库下的全部切片（GET /knowledge-bases/:knowledgeBaseId/chunks），按文档内序号排列 */
export const listChunks = (knowledgeBaseId: number): Promise<ChunkListResponse> => apiRequest(`/knowledge-bases/${knowledgeBaseId}/chunks`)

/** 触发切分（POST /documents/:documentId/process）：把已上传的文件解析成切片，不含向量化 */
export const processDocument = (knowledgeBaseId: number, documentId: number): Promise<DocumentResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents/${documentId}/process`, { method: 'POST' })

/** 触发向量化（POST /documents/:documentId/vectorize）：为已有切片生成向量，完成后文档才可被检索 */
export const vectorizeDocument = (knowledgeBaseId: number, documentId: number): Promise<DocumentResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents/${documentId}/vectorize`, { method: 'POST' })

/** 删除文档（DELETE /documents/:documentId），其下切片由服务端级联删除，返回被删除的文档 id */
export const deleteDocument = (knowledgeBaseId: number, documentId: number): Promise<DeleteDocumentResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents/${documentId}`, { method: 'DELETE' })

/** 删除单条切片（DELETE /chunks/:chunkId），返回被删除的切片 id */
export const deleteChunk = (knowledgeBaseId: number, chunkId: number): Promise<DeleteChunkResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/chunks/${chunkId}`, { method: 'DELETE' })

/** 启用/停用切片（PATCH /chunks/:chunkId/enabled），停用后该切片不参与检索，返回更新后的切片 */
export const updateChunkEnabled = (knowledgeBaseId: number, chunkId: number, enabled: boolean): Promise<ChunkResponse> =>
    apiRequest(`/knowledge-bases/${knowledgeBaseId}/chunks/${chunkId}/enabled`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
    })

/**
 * 上传文档（POST /documents，multipart 表单），服务端限制单文件 50MB，上传后处于待处理状态。
 * @param file 用户选择的文件，字段名固定为 `file`
 * @param options 切片参数：strategy 为切片策略，chunkSize 为目标长度，chunkOverlap 为相邻切片重叠长度
 * @returns 新建的文档，需再调用处理/向量化接口才可检索
 */
export const uploadDocument = (
    knowledgeBaseId: number,
    file: File,
    options: { strategy: ChunkStrategy; chunkSize: number; chunkOverlap: number }
): Promise<DocumentResponse> => {
    const body = new FormData()
    body.append('file', file)
    body.append('strategy', options.strategy)
    // 表单字段只接受字符串，数值参数需显式转换
    body.append('chunkSize', String(options.chunkSize))
    body.append('chunkOverlap', String(options.chunkOverlap))

    return apiRequest(`/knowledge-bases/${knowledgeBaseId}/documents`, {
        method: 'POST',
        body,
    })
}
