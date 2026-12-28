import type { RetrievalSearchInput, RetrievalSearchResponse } from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

/**
 * 多知识库检索（POST /retrieval/search）。
 * @param input 检索条件：query、参与检索的知识库及权重、topK、minScore、denseWeight、rerank 等
 * @returns 回显的检索参数与命中的结果列表，按相关度排序
 */
export const searchKnowledgeBases = (input: RetrievalSearchInput): Promise<RetrievalSearchResponse> =>
    apiRequest('/retrieval/search', {
        method: 'POST',
        body: JSON.stringify(input),
    })
