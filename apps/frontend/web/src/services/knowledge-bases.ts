import type {
    CreateKnowledgeBaseInput,
    DeleteKnowledgeBaseResponse,
    KnowledgeBaseListResponse,
    KnowledgeBaseResponse,
    UpdateKnowledgeBaseInput,
} from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

/** 获取当前用户的知识库列表（GET /knowledge-bases），每项自带文档数与切片数统计 */
export const listKnowledgeBases = (): Promise<KnowledgeBaseListResponse> => apiRequest('/knowledge-bases')

/** 获取单个知识库详情（GET /knowledge-bases/:id），id 不存在或不属于当前用户时抛错 */
export const getKnowledgeBase = (id: number): Promise<KnowledgeBaseResponse> => apiRequest(`/knowledge-bases/${id}`)

/** 新建知识库（POST /knowledge-bases），归属人取自 Token，name 必填、description 可选 */
export const createKnowledgeBase = (input: CreateKnowledgeBaseInput): Promise<KnowledgeBaseResponse> =>
    apiRequest('/knowledge-bases', {
        method: 'POST',
        body: JSON.stringify(input),
    })

/** 局部更新知识库（PATCH /knowledge-bases/:id），只覆盖传入的字段，未传字段保持原值 */
export const updateKnowledgeBase = (id: number, input: UpdateKnowledgeBaseInput): Promise<KnowledgeBaseResponse> =>
    apiRequest(`/knowledge-bases/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
    })

/** 删除知识库（DELETE /knowledge-bases/:id），其下文档与切片由服务端级联删除，返回被删除的 id */
export const deleteKnowledgeBase = (id: number): Promise<DeleteKnowledgeBaseResponse> =>
    apiRequest(`/knowledge-bases/${id}`, { method: 'DELETE' })
