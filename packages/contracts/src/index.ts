// ===== 认证 =====

/** 登录时提交的凭据：账号可填邮箱或用户名 */
export type AuthCredentials = {
    account: string // 邮箱或用户名，服务端两者都会尝试匹配
    password: string // 明文密码，仅在传输中出现，服务端只保存哈希
}

/** 注册时提交的凭据：邮箱与用户名分别填写，登录时二者都能作为账号 */
export type RegisterCredentials = {
    email: string // 注册邮箱，唯一，注册后需点击邮件链接验证
    username: string // 界面展示用用户名，全局唯一
    password: string // 明文密码，服务端只保存哈希
}

/** 对外暴露的用户信息，不含密码哈希等敏感字段 */
export type AuthUser = {
    id: number // 用户主键
    username: string // 展示用用户名
    email: string // 登录邮箱
}

/** 统一的成功响应外壳：data 为业务数据，success 恒为 true */
export type ApiSuccess<T> = {
    data: T // 业务数据，结构由泛型 T 决定
    success: true // 成功标记，恒为 true，失败走 ApiErrorResponse
}

/** 登录成功响应：JWT 与当前用户 */
export type LoginResponse = ApiSuccess<{
    access_token: string // 访问令牌，前端需放进 Authorization: Bearer
    user: AuthUser // 当前登录用户
}>

/** 注册成功响应，返回新用户信息 */
export type RegisterResponse = ApiSuccess<AuthUser> // 无额外字段，data 直接是 AuthUser

/** 获取当前登录用户响应 */
export type CurrentUserResponse = ApiSuccess<AuthUser> // 由 token 解析出的用户

/** 登出响应；服务端无状态，仅表示请求已被接受 */
export type LogoutResponse = {
    success: true // 固定 true，表示登出请求已处理
}

/** 邮箱验证响应，message 为可直接展示的提示文案 */
export type EmailVerifyResponse = ApiSuccess<{
    message: string // 验证结果说明，如「邮箱验证成功，请登录」
}>

// ===== 知识库 =====

/** 知识库实体，含文档数与切片数的统计 */
export type KnowledgeBase = {
    id: number // 知识库主键
    name: string // 知识库名称
    description: string | null // 描述，可为空
    documentCount: number // 文档数量（冗余统计，便于列表展示）
    chunkCount: number // 切片数量（冗余统计）
    createdAt: string // 创建时间，ISO 字符串
    updatedAt: string // 更新时间，ISO 字符串
}

/** 创建知识库入参 */
export type CreateKnowledgeBaseInput = {
    name: string // 名称，必填
    description?: string // 描述，可选
}

/** 更新知识库入参，字段均可选，仅传入需要修改的字段 */
export type UpdateKnowledgeBaseInput = {
    name?: string // 新名称，不传则不修改
    description?: string // 新描述，不传则不修改
}

/** 知识库列表响应 */
export type KnowledgeBaseListResponse = ApiSuccess<KnowledgeBase[]> // data 为知识库数组

/** 单个知识库响应 */
export type KnowledgeBaseResponse = ApiSuccess<KnowledgeBase> // data 为单个知识库

/** 删除知识库响应，仅回传被删除的 id */
export type DeleteKnowledgeBaseResponse = ApiSuccess<{ id: number }> // id 为被删除的知识库主键

// ===== 文档与切片 =====

/** 切片策略：智能、按长度、按页、按标题 */
export type ChunkStrategy =
    | 'intelligent' // 智能：按语义/结构自动分块
    | 'length' // 按长度：固定字符数切分
    | 'page' // 按页：以 PDF 等文档的页为单位
    | 'heading' // 按标题：以 markdown/文档的标题层级分组

/** 文档处理状态：待处理 → 处理中 → 已切片 → 向量化中 → 完成，或失败 */
export type DocumentStatus =
    | 'pending' // 待处理：已入库，等待解析
    | 'processing' // 处理中：正在解析/清洗
    | 'chunked' // 已切片：文本分块完成
    | 'embedding' // 向量化中：正在生成向量
    | 'completed' // 完成：切片与向量都可检索
    | 'failed' // 失败：错误原因见 errorMessage

/** 文档列表/详情项 */
export type DocumentItem = {
    id: number // 文档主键
    knowledgeBaseId: number // 所属知识库主键
    name: string // 文件名/文档名
    status: DocumentStatus // 当前处理状态
    strategy: ChunkStrategy // 使用的切片策略
    chunkSize: number // 切片目标长度
    chunkOverlap: number // 相邻切片的重叠长度
    chunkCount: number // 已生成的切片数量
    importType: string // 导入方式，如上传文件或文本粘贴
    mimeType: string // 文件 MIME 类型
    fileSize: number // 文件大小，单位字节
    errorMessage: string | null // 失败原因，成功时为空
    createdAt: string // 创建时间，ISO 字符串
    updatedAt: string // 更新时间，ISO 字符串
}

/** 文本切片项，embedded 表示是否已生成向量，enabled 表示是否参与检索 */
export type ChunkItem = {
    id: number // 切片主键
    knowledgeBaseId: number // 所属知识库主键
    documentId: number // 所属文档主键
    chunkNo: number // 切片在该文档内的序号，从 1 开始
    sourceName: string // 来源文档名，检索结果展示用
    content: string // 切片正文
    charCount: number // 正文字符数
    embedded: boolean // 是否已生成向量
    enabled: boolean // 是否参与检索，可手动停用
    metadata: Record<string, unknown> // 附加元数据，如页码、标题路径
    createdAt: string // 创建时间，ISO 字符串
    updatedAt: string // 更新时间，ISO 字符串
}

/** 文档列表响应 */
export type DocumentListResponse = ApiSuccess<DocumentItem[]> // data 为文档数组

/** 单个文档响应 */
export type DocumentResponse = ApiSuccess<DocumentItem> // data 为单个文档

/** 切片列表响应 */
export type ChunkListResponse = ApiSuccess<ChunkItem[]> // data 为切片数组

/** 单个切片响应 */
export type ChunkResponse = ApiSuccess<ChunkItem> // data 为单个切片

/** 删除文档响应 */
export type DeleteDocumentResponse = ApiSuccess<{ id: number }> // id 为被删除的文档主键

/** 删除切片响应 */
export type DeleteChunkResponse = ApiSuccess<{ id: number }> // id 为被删除的切片主键

// ===== 检索与问答 =====

/** 参与检索的知识库及其权重 */
export type RetrievalKnowledgeBaseInput = {
    knowledgeBaseId: number // 知识库主键
    weight: number // 该库结果的权重，多库融合时按此加权
}

/** 检索入参：denseWeight 控制向量检索占比，rerank 控制是否重排 */
export type RetrievalSearchInput = {
    query: string // 检索问题
    knowledgeBases: RetrievalKnowledgeBaseInput[] // 参与检索的知识库及权重
    topK: number // 返回的结果条数上限
    minScore: number // 相关度得分下限，低于则丢弃
    denseWeight: number // 向量检索占比，其余分给关键词检索
    rerank: boolean // 是否对候选结果做重排
    rerankModel?: string // 重排模型名，不传则用默认模型
}

/** 单条检索结果，score 为相关度得分 */
export type RetrievalResult = {
    chunkId: number // 命中的切片主键
    knowledgeBaseId: number // 所属知识库主键
    knowledgeBaseName: string // 所属知识库名称，直接展示用
    documentId: number // 所属文档主键
    sourceName: string // 来源文档名
    content: string // 切片正文，用于拼接上下文与展示
    score: number // 相关度得分
    metadata: Record<string, unknown> // 附加元数据，如页码
}

/** 检索响应，回显请求参数便于前端对齐状态 */
export type RetrievalSearchResponse = ApiSuccess<{
    query: string // 实际执行的查询语句
    params: RetrievalSearchInput // 回显的检索参数
    results: RetrievalResult[] // 命中的结果列表
}>

/** 知识库问答入参，与检索参数完全一致 */
export type KnowledgeQaInput = RetrievalSearchInput // 复用检索入参，问答前先检索

/** 知识库问答（非流式）响应，sources 为引用来源 */
export type KnowledgeQaResponse = ApiSuccess<{
    query: string // 用户问题
    answer: string // 模型生成的完整回答
    sources: RetrievalResult[] // 回答所引用的检索结果
    params: RetrievalSearchInput // 生效的检索参数
}>

/** 问答耗时与 token 消耗统计 */
export type KnowledgeQaStats = {
    durationMs: number // 总耗时，单位毫秒
    inputTokens: number | null // 输入 token 数，模型未返回时为 null
    outputTokens: number | null // 输出 token 数，模型未返回时为 null
}

/** 问答流式事件：先推检索来源，再推推理/回答增量，最后 done 或 error */
export type KnowledgeQaStreamEvent =
    | {
          type: 'retrieval' // 检索完成事件
          query: string // 本次检索的问题
          sources: RetrievalResult[] // 命中的来源列表
      }
    | {
          type: 'reasoning_delta' // 推理过程增量事件
          content: string // 本次新增的推理文本片段
      }
    | {
          type: 'answer_delta' // 回答正文增量事件
          content: string // 本次新增的回答文本片段
      }
    | {
          type: 'done' // 流结束事件
          stats: KnowledgeQaStats // 本次问答的统计信息
      }
    | {
          type: 'error' // 错误事件，流内可能实时冒出
          message: string // 错误描述
      }

// ===== 服务调用（对外 API） =====

/** 服务调用能力：检索或知识库问答 */
export type ServiceCapability =
    | 'retrieval' // 只返回检索结果
    | 'knowledge_qa' // 返回基于检索的回答

/** 服务调用配置，即去掉 query 的检索参数（查询内容由调用方实时传入） */
export type ServiceCallConfig = Omit<RetrievalSearchInput, 'query'> // 除 query 外的检索参数

/** API Key 及其创建者信息 */
export type ApiKey = {
    id: string // 主键，字符串形式
    serviceCallId: string // 所属服务调用主键
    name: string // 密钥名称，便于区分用途
    key: string // 密钥明文，调用方放在请求头里
    creator: string // 创建者标识
    createdAt: string // 创建时间，ISO 字符串
    updatedAt: string // 更新时间，ISO 字符串
}

/** 服务调用实体，包含能力、配置与名下所有 API Key */
export type ServiceCall = {
    id: string // 主键，字符串形式
    capability: ServiceCapability // 该服务提供的能力
    name: string // 服务名称
    description: string | null // 服务描述，可为空
    config: ServiceCallConfig // 固定的检索配置
    apiKeys: ApiKey[] // 该服务下的所有密钥
    createdAt: string // 创建时间，ISO 字符串
    updatedAt: string // 更新时间，ISO 字符串
}

/** 创建服务调用入参 */
export type CreateServiceCallInput = {
    capability: ServiceCapability // 选择能力
    name: string // 服务名称
    description?: string // 服务描述，可选
    config: ServiceCallConfig // 检索配置
}

/** 创建 API Key 入参，密钥本身由服务端生成 */
export type CreateApiKeyInput = {
    name: string // 密钥名称
}

/** 服务调用列表响应 */
export type ServiceCallListResponse = ApiSuccess<ServiceCall[]> // data 为服务调用数组

/** 单个服务调用响应 */
export type ServiceCallResponse = ApiSuccess<ServiceCall> // data 为单个服务调用

/** 单个 API Key 响应 */
export type ApiKeyResponse = ApiSuccess<ApiKey> // data 为新建的密钥

/** 对外检索接口的请求体 */
export type ServiceRetrievalRequest = {
    query: string // 调用方的问题
}

/** 对外对话接口的请求体，conversationId 用于延续多轮会话 */
export type ServiceChatRequest = {
    message: string // 本轮用户消息
    query?: string // 可选：自定义检索语句，不传则由 message 推导
    conversationId?: string // 可选：会话标识，用于多轮上下文
}

/** 服务调用流式事件：先推 metadata（请求号与会话号），再复用问答事件 */
export type ServiceCallStreamEvent =
    | {
          type: 'metadata' // 首帧元信息事件
          requestId: string // 本次请求的唯一编号，便于排查
          conversationId: string // 会话编号，后续轮次沿用
      }
    | KnowledgeQaStreamEvent // 其余事件与问答流一致

/** 统一错误响应结构，message 可能是数组（校验错误逐条返回） */
export type ApiErrorResponse = {
    error: string // 错误类型/码，如 Unauthorized
    message: string | string[] // 错误描述，校验失败时为多条文案
    statusCode: number // HTTP 状态码
}
