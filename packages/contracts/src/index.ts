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

export type ApiErrorResponse = {
    error: string
    message: string | string[]
    statusCode: number
}
