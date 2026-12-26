export type AuthCredentials = {
    username: string
    password: string
}

export type AuthUser = {
    id: number
    username: string
}

export type ApiSuccess<T> = {
    data: T
    success: true
}

export type LoginResponse = ApiSuccess<{
    access_token: string
    user: AuthUser
}>

export type RegisterResponse = ApiSuccess<AuthUser>

export type CurrentUserResponse = ApiSuccess<AuthUser>

export type LogoutResponse = {
    success: true
}

export type KnowledgeBase = {
    id: number
    name: string
    description: string | null
    documentCount: number
    chunkCount: number
    createdAt: string
    updatedAt: string
}

export type CreateKnowledgeBaseInput = {
    name: string
    description?: string
}

export type UpdateKnowledgeBaseInput = {
    name?: string
    description?: string
}

export type KnowledgeBaseListResponse = ApiSuccess<KnowledgeBase[]>

export type KnowledgeBaseResponse = ApiSuccess<KnowledgeBase>

export type DeleteKnowledgeBaseResponse = ApiSuccess<{ id: number }>

export type ChunkStrategy = 'intelligent' | 'length' | 'page' | 'heading'

export type DocumentStatus = 'pending' | 'processing' | 'chunked' | 'embedding' | 'completed' | 'failed'

export type DocumentItem = {
    id: number
    knowledgeBaseId: number
    name: string
    status: DocumentStatus
    strategy: ChunkStrategy
    chunkSize: number
    chunkOverlap: number
    chunkCount: number
    importType: string
    mimeType: string
    fileSize: number
    errorMessage: string | null
    createdAt: string
    updatedAt: string
}

export type ChunkItem = {
    id: number
    knowledgeBaseId: number
    documentId: number
    chunkNo: number
    sourceName: string
    content: string
    charCount: number
    embedded: boolean
    enabled: boolean
    metadata: Record<string, unknown>
    createdAt: string
    updatedAt: string
}

export type DocumentListResponse = ApiSuccess<DocumentItem[]>

export type DocumentResponse = ApiSuccess<DocumentItem>

export type ChunkListResponse = ApiSuccess<ChunkItem[]>

export type ChunkResponse = ApiSuccess<ChunkItem>

export type DeleteDocumentResponse = ApiSuccess<{ id: number }>

export type DeleteChunkResponse = ApiSuccess<{ id: number }>

export type RetrievalKnowledgeBaseInput = {
    knowledgeBaseId: number
    weight: number
}

export type RetrievalSearchInput = {
    query: string
    knowledgeBases: RetrievalKnowledgeBaseInput[]
    topK: number
    minScore: number
    denseWeight: number
    rerank: boolean
    rerankModel?: string
}

export type RetrievalResult = {
    chunkId: number
    knowledgeBaseId: number
    knowledgeBaseName: string
    documentId: number
    sourceName: string
    content: string
    score: number
    metadata: Record<string, unknown>
}

export type RetrievalSearchResponse = ApiSuccess<{
    query: string
    params: RetrievalSearchInput
    results: RetrievalResult[]
}>

export type KnowledgeQaInput = RetrievalSearchInput

export type KnowledgeQaResponse = ApiSuccess<{
    query: string
    answer: string
    sources: RetrievalResult[]
    params: RetrievalSearchInput
}>

export type KnowledgeQaStats = {
    durationMs: number
    inputTokens: number | null
    outputTokens: number | null
}

export type KnowledgeQaStreamEvent =
    | {
          type: 'retrieval'
          query: string
          sources: RetrievalResult[]
      }
    | {
          type: 'reasoning_delta'
          content: string
      }
    | {
          type: 'answer_delta'
          content: string
      }
    | {
          type: 'done'
          stats: KnowledgeQaStats
      }
    | {
          type: 'error'
          message: string
      }

export type ServiceCapability = 'retrieval' | 'knowledge_qa'

export type ServiceCallConfig = Omit<RetrievalSearchInput, 'query'>

export type ApiKey = {
    id: string
    serviceCallId: string
    name: string
    key: string
    creator: string
    createdAt: string
    updatedAt: string
}

export type ServiceCall = {
    id: string
    capability: ServiceCapability
    name: string
    description: string | null
    config: ServiceCallConfig
    apiKeys: ApiKey[]
    createdAt: string
    updatedAt: string
}

export type CreateServiceCallInput = {
    capability: ServiceCapability
    name: string
    description?: string
    config: ServiceCallConfig
}

export type CreateApiKeyInput = {
    name: string
}

export type ServiceCallListResponse = ApiSuccess<ServiceCall[]>

export type ServiceCallResponse = ApiSuccess<ServiceCall>

export type ApiKeyResponse = ApiSuccess<ApiKey>

export type ServiceRetrievalRequest = {
    query: string
}

export type ServiceChatRequest = {
    message: string
    query?: string
    conversationId?: string
}

export type ServiceCallStreamEvent =
    | {
          type: 'metadata'
          requestId: string
          conversationId: string
      }
    | KnowledgeQaStreamEvent

export type ApiErrorResponse = {
    error: string
    message: string | string[]
    statusCode: number
}
