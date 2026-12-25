import type { RetrievalSearchInput, RetrievalSearchResponse } from '@zzx-rag-ai/contracts'

import { apiRequest } from './api'

export const searchKnowledgeBases = (input: RetrievalSearchInput): Promise<RetrievalSearchResponse> =>
    apiRequest('/retrieval/search', {
        method: 'POST',
        body: JSON.stringify(input),
    })
