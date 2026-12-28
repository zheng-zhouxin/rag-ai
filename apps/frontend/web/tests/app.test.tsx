/**
 * App 级集成测试：用自建的 fetch 替身替换网络层，在真实路由、状态与组件树之上验证用户可见行为。
 * 断言统一走可访问性角色（role / label / name），与实现细节解耦；前置条件通过 localStorage 登录态、
 * window.innerWidth 视口宽度和 history 初始路由来控制，每个用例都从同一份干净状态起步。
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '../src/App'
import { currentUser } from '../src/services/auth'

// 全局 fetch 替身：beforeEach 中重新装载实现，用例可通过 mock.calls 反查真实发出的请求与负载。
const fetchMock = vi.fn<typeof fetch>()

/**
 * 构造普通 JSON 响应，统一携带 Content-Type，供 service 层的 response.json() 正常解析。
 * @param status 用于模拟 201 创建成功等非 200 状态。
 */
const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })

/**
 * 构造 text/event-stream 响应：把每个事件按 SSE 帧格式（event: + data: 加空行）依次写入可读流，
 * 用来驱动知识问答页对检索结果、思考过程、回答增量与统计信息的流式渲染。
 */
const sseResponse = (events: Array<Record<string, unknown>>) => {
    const encoder = new TextEncoder()
    return new Response(
        new ReadableStream({
            start(controller) {
                events.forEach(event => {
                    controller.enqueue(encoder.encode(`event: ${event.type}\r\ndata: ${JSON.stringify(event)}\r\n\r\n`))
                })
                controller.close()
            },
        }),
        { headers: { 'Content-Type': 'text/event-stream' } }
    )
}

// 用例共享的固定数据：知识库、切片、文档各一份，字段顺序与后端 DTO 对齐，便于直接比对渲染结果。
const initialKnowledgeBase = {
    id: 1,
    name: '张三',
    description: '学生成绩知识库',
    documentCount: 0,
    chunkCount: 0,
    createdAt: '2026-08-03T08:00:00.000Z',
    updatedAt: '2026-08-03T08:00:00.000Z',
}

const initialChunk = {
    id: 11,
    knowledgeBaseId: 1,
    documentId: 1,
    chunkNo: 0,
    sourceName: '成绩资料.md',
    content: '学生姓名: 张三\n成绩: 100',
    charCount: 23,
    embedded: true,
    enabled: true,
    metadata: { strategy: 'intelligent' },
    createdAt: '2026-08-03T08:00:00.000Z',
    updatedAt: '2026-08-03T08:00:00.000Z',
}

const initialDocument = {
    id: 1,
    knowledgeBaseId: 1,
    name: '成绩资料.md',
    status: 'completed',
    strategy: 'intelligent',
    chunkSize: 1000,
    chunkOverlap: 100,
    chunkCount: 1,
    importType: '本地上传',
    mimeType: 'text/markdown',
    fileSize: 128,
    errorMessage: null,
    createdAt: '2026-08-03T08:00:00.000Z',
    updatedAt: '2026-08-03T08:00:00.000Z',
}

/**
 * 用例的公共前置：重置 fetch 替身与内存数据集，安装按 URL 分派的 mock 实现，并清空登录态、
 * 固定桌面视口（1024px）与根路由；个别用例再按需覆盖 token、视口或初始路径。
 */
describe('App', () => {
    // 用例间可变的后端状态：文档、切片与服务调用集合由 mock 直接读写，模拟服务端的状态推进。
    let mockDocuments: Array<Record<string, unknown>>
    let mockChunks: Array<Record<string, unknown>>
    let mockServiceCalls: Array<Record<string, unknown>>

    beforeEach(() => {
        fetchMock.mockReset()
        // 默认无文档、各含一条初始切片，需要多文档或多切片的用例自行追加。
        mockDocuments = []
        mockChunks = [initialChunk]
        mockServiceCalls = []
        fetchMock.mockImplementation(async (input, init) => {
            // 统一归一化 URL：兼容 string / URL / Request 三种 fetch 入参形式，后续按结尾或正则分派。
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
            const method = init?.method ?? 'GET'
            const requestBody = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, string>) : undefined

            // 认证域：注册回显请求中的邮箱与用户名，登录额外返回固定 access_token，便于断言本地会话写入。
            if (url.endsWith('/api/user/register') && requestBody) {
                return jsonResponse({ data: { id: 1, username: requestBody.username, email: requestBody.email }, success: true })
            }
            if (url.endsWith('/api/auth/login') && requestBody) {
                return jsonResponse({
                    data: {
                        access_token: 'test-access-token',
                        user: { id: 1, username: 'demo-user', email: 'demo@example.com' },
                    },
                    success: true,
                })
            }
            if (url.endsWith('/api/auth/logout')) {
                return jsonResponse({ success: true })
            }
            if (url.endsWith('/api/currentUser')) {
                return jsonResponse({ data: { id: 1, username: 'demo-user', email: 'demo@example.com' }, success: true })
            }
            // 服务调用域：列表按 capability 过滤，创建后写入内存集合并固定返回 svc-1，供后续 API Key 子路由定位父级。
            if (url.includes('/api/service-calls?capability=') && method === 'GET') {
                const capability = new URL(url, window.location.origin).searchParams.get('capability')
                return jsonResponse({ data: mockServiceCalls.filter(serviceCall => serviceCall.capability === capability), success: true })
            }
            if (url.endsWith('/api/service-calls') && method === 'POST' && requestBody) {
                const serviceCall = {
                    id: 'svc-1',
                    capability: requestBody.capability,
                    name: requestBody.name,
                    description: requestBody.description || null,
                    config: requestBody.config,
                    apiKeys: [],
                    createdAt: '2026-08-04T08:00:00.000Z',
                    updatedAt: '2026-08-04T08:00:00.000Z',
                }
                mockServiceCalls.unshift(serviceCall)
                return jsonResponse({ data: serviceCall, success: true }, 201)
            }
            // API Key：首个返回 mk_test_key，之后按序号追加后缀，便于断言新生成的 Key 与旧 Key 互不覆盖。
            const serviceApiKeyMatch = url.match(/\/api\/service-calls\/(svc-\d+)\/api-keys$/)
            if (serviceApiKeyMatch && method === 'POST' && requestBody) {
                const serviceCall = mockServiceCalls.find(item => item.id === serviceApiKeyMatch[1])
                const keyIndex = Array.isArray(serviceCall?.apiKeys) ? serviceCall.apiKeys.length : 0
                const apiKey = {
                    id: `key-${keyIndex + 1}`,
                    serviceCallId: serviceApiKeyMatch[1],
                    name: requestBody.name,
                    key: keyIndex === 0 ? 'mk_test_key' : `mk_test_key_${keyIndex + 1}`,
                    creator: 'demo-user',
                    createdAt: '2026-08-04T08:00:00.000Z',
                    updatedAt: '2026-08-04T08:00:00.000Z',
                }
                if (serviceCall) {
                    serviceCall.apiKeys = [...(serviceCall.apiKeys as Array<Record<string, unknown>>), apiKey]
                }
                return jsonResponse({ data: apiKey, success: true }, 201)
            }
            // 知识库域：创建固定返回 id=2，列表恒为初始知识库，使“共 N 个知识库”的计数断言稳定可预期。
            if (url.endsWith('/api/knowledge-bases') && method === 'POST' && requestBody) {
                return jsonResponse(
                    {
                        data: {
                            ...initialKnowledgeBase,
                            id: 2,
                            name: requestBody.name,
                            description: requestBody.description || null,
                        },
                        success: true,
                    },
                    201
                )
            }
            if (url.endsWith('/api/knowledge-bases') && method === 'GET') {
                return jsonResponse({ data: [initialKnowledgeBase], success: true })
            }
            if (url.endsWith('/api/knowledge-bases/1') && method === 'GET') {
                return jsonResponse({ data: initialKnowledgeBase, success: true })
            }
            if (url.endsWith('/api/knowledge-bases/2') && method === 'PATCH' && requestBody) {
                return jsonResponse({
                    data: {
                        ...initialKnowledgeBase,
                        id: 2,
                        name: requestBody.name,
                        description: requestBody.description || null,
                    },
                    success: true,
                })
            }
            if (url.endsWith('/api/knowledge-bases/2') && method === 'DELETE') {
                return jsonResponse({ data: { id: 2 }, success: true })
            }
            // 文档域：列表读内存集合；上传接收 multipart，用文件名/类型/大小回填文档，初始状态为 pending。
            if (url.endsWith('/api/knowledge-bases/1/documents') && method === 'GET') {
                return jsonResponse({ data: mockDocuments, success: true })
            }
            if (url.endsWith('/api/knowledge-bases/1/documents') && method === 'POST' && init?.body instanceof FormData) {
                const formData = init.body
                const upload = formData.get('file')
                const document = {
                    id: 2,
                    knowledgeBaseId: 1,
                    name: upload instanceof File ? upload.name : '上传文档.pdf',
                    status: 'pending',
                    strategy: formData.get('strategy') ?? 'intelligent',
                    chunkSize: Number(formData.get('chunkSize') ?? 1000),
                    chunkOverlap: Number(formData.get('chunkOverlap') ?? 100),
                    chunkCount: 0,
                    importType: '本地上传',
                    mimeType: upload instanceof File ? upload.type : 'application/pdf',
                    fileSize: upload instanceof File ? upload.size : 0,
                    errorMessage: null,
                    createdAt: '2026-08-03T08:00:00.000Z',
                    updatedAt: '2026-08-03T08:00:00.000Z',
                }
                mockDocuments.push(document)
                return jsonResponse({ data: document, success: true }, 201)
            }
            if (url.endsWith('/api/knowledge-bases/1/documents/2/process') && method === 'POST') {
                const document = mockDocuments.find(item => item.id === 2)
                if (!document) {
                    return jsonResponse({ error: 'Not Found', message: '文档不存在', statusCode: 404 }, 404)
                }
                document.status = 'chunked'
                document.chunkCount = 1
                mockChunks.push({
                    ...initialChunk,
                    id: 12,
                    documentId: 2,
                    sourceName: document.name as string,
                    content: 'course',
                    charCount: 6,
                    embedded: false,
                })
                return jsonResponse({ data: document, success: true }, 201)
            }
            if (url.endsWith('/api/knowledge-bases/1/documents/2/vectorize') && method === 'POST') {
                const document = mockDocuments.find(item => item.id === 2)
                if (!document) {
                    return jsonResponse({ error: 'Not Found', message: '文档不存在', statusCode: 404 }, 404)
                }
                document.status = 'completed'
                const chunks = mockChunks.filter(item => item.documentId === 2)
                chunks.forEach(chunk => {
                    chunk.embedded = true
                })
                return jsonResponse({ data: document, success: true }, 201)
            }
            const documentDeleteMatch = url.match(/\/api\/knowledge-bases\/1\/documents\/(\d+)$/)
            if (documentDeleteMatch && method === 'DELETE') {
                const documentId = Number(documentDeleteMatch[1])
                mockDocuments = mockDocuments.filter(document => document.id !== documentId)
                mockChunks = mockChunks.filter(chunk => chunk.documentId !== documentId)
                return jsonResponse({ data: { id: documentId }, success: true })
            }
            if (url.endsWith('/api/knowledge-bases/1/chunks') && method === 'GET') {
                return jsonResponse({ data: mockChunks, success: true })
            }
            const chunkEnabledMatch = url.match(/\/api\/knowledge-bases\/1\/chunks\/(\d+)\/enabled$/)
            if (chunkEnabledMatch && method === 'PATCH' && requestBody) {
                const chunkId = Number(chunkEnabledMatch[1])
                const chunk = mockChunks.find(item => item.id === chunkId)
                if (!chunk) {
                    return jsonResponse({ error: 'Not Found', message: '切片不存在', statusCode: 404 }, 404)
                }
                chunk.enabled = Boolean(requestBody.enabled)
                chunk.metadata = { ...(chunk.metadata as Record<string, unknown>), enabled: chunk.enabled }
                return jsonResponse({ data: chunk, success: true })
            }
            const chunkDeleteMatch = url.match(/\/api\/knowledge-bases\/1\/chunks\/(\d+)$/)
            if (chunkDeleteMatch && method === 'DELETE') {
                const chunkId = Number(chunkDeleteMatch[1])
                mockChunks = mockChunks.filter(chunk => chunk.id !== chunkId)
                return jsonResponse({ data: { id: chunkId }, success: true })
            }
            if (url.endsWith('/api/retrieval/search') && method === 'POST') {
                return jsonResponse({
                    data: {
                        query: '张三 成绩是多少？',
                        params: requestBody,
                        results: [
                            {
                                chunkId: 11,
                                knowledgeBaseId: 1,
                                knowledgeBaseName: '张三',
                                documentId: 1,
                                sourceName: '成绩资料.md',
                                content: '学生姓名: 张三\n成绩: 100',
                                score: 0.99,
                                metadata: {},
                            },
                        ],
                    },
                    success: true,
                })
            }
            if (url.endsWith('/api/knowledge-qa/chat/stream') && method === 'POST') {
                return sseResponse([
                    {
                        type: 'retrieval',
                        query: requestBody?.query,
                        sources: [
                            {
                                chunkId: 11,
                                knowledgeBaseId: 1,
                                knowledgeBaseName: '张三',
                                documentId: 1,
                                sourceName: '成绩资料.md',
                                content: '学生姓名: 张三\n成绩: 100',
                                score: 0.99,
                                metadata: {},
                            },
                        ],
                    },
                    { type: 'reasoning_delta', content: '先定位成绩资料，再核对学员姓名和成绩字段。' },
                    { type: 'answer_delta', content: '张三 的成绩是 100 分。[资料1]' },
                    {
                        type: 'done',
                        stats: {
                            durationMs: 8570,
                            inputTokens: 1706,
                            outputTokens: 444,
                        },
                    },
                ])
            }
            return jsonResponse({ error: 'Not Found', message: '接口不存在', statusCode: 404 }, 404)
        })
        vi.stubGlobal('fetch', fetchMock)
        localStorage.clear()
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024, writable: true })
        window.history.pushState({}, '', '/')
    })

    it('未登录访问工作台会进入 Docs 风格登录页', () => {
        render(<App />)

        expect(window.location.pathname).toBe('/account/login')
        expect(screen.getByRole('heading', { name: '知识库' })).toBeInTheDocument()
        expect(screen.getByText('“让每一份知识都可检索，让每一次回答都有依据”')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
    })

    it('登录后打开 Docs 风格工作台并加载当前用户的知识库', async () => {
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        expect(window.location.pathname).toBe('/knowledge-bases')
        expect(screen.getByRole('link', { name: '知识库首页' })).toBeInTheDocument()
        expect(screen.getByRole('heading', { name: '知识库' })).toBeInTheDocument()
        expect(await screen.findByText('学生成绩知识库')).toBeInTheDocument()
        expect(screen.getByText('共 1 个知识库')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: '知识库' })).toHaveAttribute('data-active', 'true')
        const workspaceNavigation = screen.getByText('工作台').parentElement
        expect(workspaceNavigation).not.toBeNull()
        expect(within(workspaceNavigation!).queryByRole('link', { name: '文档管理' })).not.toBeInTheDocument()
        expect(within(workspaceNavigation!).queryByRole('link', { name: '切片管理' })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: '文档管理' })).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: '切片管理' })).not.toBeInTheDocument()
        expect(screen.getByRole('link', { name: '管理张三' })).toHaveAttribute('href', '/knowledge-bases/1')
        const listRequest = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/api/knowledge-bases'))
        expect((listRequest?.[1]?.headers as Headers).get('Authorization')).toBe('Bearer mock-token')
    })

    it('知识库为空时显示居中占位提示', async () => {
        fetchMock.mockImplementation(async (input, init) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
            if (url.endsWith('/api/knowledge-bases') && (init?.method ?? 'GET') === 'GET') {
                return jsonResponse({ data: [], success: true })
            }
            return jsonResponse({ error: 'Not Found', message: '接口不存在', statusCode: 404 }, 404)
        })
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        expect(await screen.findByText('暂无知识库')).toBeInTheDocument()
        expect(screen.getByText('创建一个知识库，开始管理你的内容。')).toBeInTheDocument()
    })

    it('从知识库进入带上下文的文档管理页面', async () => {
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        fireEvent.click(await screen.findByRole('link', { name: '管理张三' }))

        const breadcrumb = await screen.findByRole('navigation', { name: 'breadcrumb' })
        await screen.findByRole('tablist', { name: '知识库内容' })
        expect(window.location.pathname).toBe('/knowledge-bases/1/documents')
        expect(within(breadcrumb).getByRole('link', { name: '知识库' })).toHaveAttribute('href', '/knowledge-bases')
        expect(within(breadcrumb).getByRole('link', { name: '张三' })).toHaveAttribute('aria-current', 'page')

        const tabs = screen.getByRole('tablist', { name: '知识库内容' })
        const documentsTab = within(tabs).getByRole('tab', { name: '文档管理' })
        const chunksTab = within(tabs).getByRole('tab', { name: '切片管理' })
        expect(documentsTab).toHaveAttribute('aria-selected', 'true')
        expect(chunksTab).toHaveAttribute('aria-selected', 'false')

        fireEvent.mouseDown(chunksTab, { button: 0 })
        await waitFor(() => expect(window.location.pathname).toBe('/knowledge-bases/1/chunks'))
        await waitFor(() => expect(chunksTab).toHaveAttribute('aria-selected', 'true'))

        fireEvent.click(within(breadcrumb).getByRole('link', { name: '知识库' }))
        expect(window.location.pathname).toBe('/knowledge-bases')
    })

    it('桌面端侧栏支持触发器和快捷键开合', () => {
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        fireEvent.click(screen.getByRole('button', { name: '收起侧栏' }))
        expect(screen.getByRole('button', { name: '展开侧栏' })).toBeInTheDocument()

        fireEvent.keyDown(window, { ctrlKey: true, key: 'b' })
        expect(screen.getByRole('button', { name: '收起侧栏' })).toBeInTheDocument()
    })

    it('移动端使用抽屉导航并在跳转后自动关闭', async () => {
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 375, writable: true })
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        fireEvent.click(screen.getByRole('button', { name: '展开侧栏' }))
        const workspaceNavigation = (await screen.findByText('工作台')).parentElement
        expect(workspaceNavigation).not.toBeNull()
        expect(within(workspaceNavigation!).queryByRole('link', { name: '文档管理' })).not.toBeInTheDocument()
        expect(within(workspaceNavigation!).queryByRole('link', { name: '切片管理' })).not.toBeInTheDocument()
        fireEvent.click(within(workspaceNavigation!).getByRole('link', { name: '检索调试' }))

        expect(window.location.pathname).toBe('/debug')
        expect(screen.getByRole('heading', { name: '检索调试' })).toBeInTheDocument()
        expect(screen.queryByRole('link', { name: '切片管理' })).not.toBeInTheDocument()
    })

    it('退出登录清理 token 并保留当前工作台回跳地址', () => {
        localStorage.setItem('token', 'mock-token')
        localStorage.setItem('username', 'demo-user')
        window.history.pushState({}, '', '/knowledge-bases/1/documents')
        render(<App />)

        fireEvent.click(screen.getByRole('button', { name: '退出登录' }))

        expect(localStorage.getItem('token')).toBeNull()
        expect(localStorage.getItem('username')).toBeNull()
        const logoutRequest = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/api/auth/logout'))
        expect((logoutRequest?.[1]?.headers as Headers).get('Authorization')).toBe('Bearer mock-token')
        expect(window.location.pathname).toBe('/account/login')
        expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/knowledge-bases/1/documents')
    })

    it('登录页保持 Docs 的同页登录注册切换', () => {
        window.history.pushState({}, '', '/account/login')
        render(<App />)

        fireEvent.click(screen.getByRole('button', { name: '注册' }))
        expect(screen.getByText(/已有账号/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '注册' })).toHaveAttribute('type', 'submit')
        expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
        expect(screen.queryByLabelText('确认密码')).not.toBeInTheDocument()
    })

    it('注册提交后提示查收验证邮件并切回登录', async () => {
        window.history.pushState({}, '', '/account/login')
        render(<App />)

        fireEvent.click(screen.getByRole('button', { name: '注册' }))
        fireEvent.change(screen.getByLabelText('邮箱'), { target: { value: 'demo@example.com' } })
        fireEvent.change(screen.getByLabelText('用户名'), { target: { value: 'demo-user' } })
        fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'demo-password' } })
        fireEvent.click(screen.getByRole('button', { name: '注册' }))

        expect(await screen.findByText('注册成功，请查收验证邮件后登录')).toBeInTheDocument()
        // 注册成功后切回登录态，用户名与邮箱输入框合并为账号输入框，且账号预填刚注册的邮箱
        expect(screen.queryByLabelText('用户名')).not.toBeInTheDocument()
        expect(screen.getByLabelText('邮箱 / 用户名')).toHaveValue('demo@example.com')
        expect(screen.getByLabelText('密码')).toHaveValue('demo-password')
    })

    it('登录提交写入本地 token 并进入工作台', async () => {
        window.history.pushState({}, '', '/account/login')
        render(<App />)

        fireEvent.change(screen.getByLabelText('邮箱 / 用户名'), { target: { value: 'demo@example.com' } })
        fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'demo-password' } })
        fireEvent.click(screen.getByRole('button', { name: '登录' }))

        expect(await screen.findByText('学生成绩知识库')).toBeInTheDocument()
        expect(screen.getByText('demo-user')).toBeInTheDocument()
        expect(window.location.pathname).toBe('/knowledge-bases')
        expect(localStorage.getItem('token')).toBe('test-access-token')
        expect(localStorage.getItem('username')).toBe('demo-user')
        // 账号原样提交到 account 字段，由服务端决定用邮箱还是用户名匹配
        const loginRequest = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/api/auth/login'))
        expect(JSON.parse(String(loginRequest?.[1]?.body))).toEqual({ account: 'demo@example.com', password: 'demo-password' })
    })

    it('登录失败时展示后端错误且不创建会话', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized', message: '邮箱/用户名或密码错误', statusCode: 401 }, 401))
        window.history.pushState({}, '', '/account/login')
        render(<App />)

        fireEvent.change(screen.getByLabelText('邮箱 / 用户名'), { target: { value: 'demo-user' } })
        fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'wrong-password' } })
        fireEvent.click(screen.getByRole('button', { name: '登录' }))

        expect(await screen.findByText('邮箱/用户名或密码错误')).toBeInTheDocument()
        expect(localStorage.getItem('token')).toBeNull()
        expect(window.location.pathname).toBe('/account/login')
    })

    it('受保护请求返回 401 时清理会话并返回登录页', async () => {
        localStorage.setItem('token', 'expired-token')
        window.history.pushState({}, '', '/knowledge-bases')
        render(<App />)
        fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized', message: '登录状态已失效', statusCode: 401 }, 401))

        await expect(currentUser()).rejects.toMatchObject({ status: 401 })
        await waitFor(() => expect(window.location.pathname).toBe('/account/login'))
        expect(localStorage.getItem('token')).toBeNull()
        expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/knowledge-bases')
    })

    it('知识库页通过真实接口完成创建、编辑和删除', async () => {
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        expect(await screen.findByText('学生成绩知识库')).toBeInTheDocument()
        const searchInput = screen.getByRole('searchbox', { name: '搜索知识库名称' })
        fireEvent.change(searchInput, { target: { value: '不存在' } })
        expect(screen.getByText('未找到知识库')).toBeInTheDocument()

        fireEvent.change(searchInput, { target: { value: '' } })
        fireEvent.click(screen.getByRole('button', { name: '创建知识库' }))

        const dialog = screen.getByRole('dialog')
        fireEvent.change(within(dialog).getByLabelText('知识库名称'), { target: { value: '课程资料' } })
        fireEvent.change(within(dialog).getByLabelText('描述'), { target: { value: '课程静态资料' } })
        fireEvent.click(within(dialog).getByRole('button', { name: '创建' }))

        expect(await screen.findByText('课程资料')).toBeInTheDocument()
        expect(screen.getByText('共 2 个知识库')).toBeInTheDocument()
        expect(screen.getByText('知识库创建成功')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '编辑课程资料' }))
        const editDialog = screen.getByRole('dialog')
        const editNameInput = within(editDialog).getByLabelText('知识库名称')
        fireEvent.change(editNameInput, { target: { value: '课程知识库' } })
        fireEvent.click(within(editDialog).getByRole('button', { name: '保存' }))
        expect(await screen.findByText('课程知识库')).toBeInTheDocument()
        expect(screen.getByText('知识库已更新')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '删除课程知识库' }))
        const deleteDialog = screen.getByRole('dialog')
        fireEvent.click(within(deleteDialog).getByRole('button', { name: '确认删除' }))
        await waitFor(() => expect(screen.queryByText('课程知识库')).not.toBeInTheDocument())
        expect(screen.getByText('共 1 个知识库')).toBeInTheDocument()
        expect(screen.getByText('知识库已删除')).toBeInTheDocument()

        const createRequest = fetchMock.mock.calls.find(
            ([input, init]) => String(input).endsWith('/api/knowledge-bases') && init?.method === 'POST'
        )
        expect(JSON.parse(String(createRequest?.[1]?.body))).toEqual({ name: '课程资料', description: '课程静态资料' })
    })

    it('文档页通过上传子路由完成文件选择、切分、向量化和切片跳转', async () => {
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/knowledge-bases/1/documents')
        render(<App />)

        const searchInput = await screen.findByRole('searchbox', { name: '搜索文档名称' })
        expect(screen.getByRole('region', { name: '文档列表' })).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto')
        fireEvent.change(searchInput, { target: { value: 'missing' } })
        expect(screen.getByText('暂无匹配的文档')).toBeInTheDocument()

        fireEvent.change(searchInput, { target: { value: '' } })

        const uploadDocumentLink = screen.getByRole('link', { name: '上传文档' })
        expect(uploadDocumentLink).toHaveClass('text-primary-foreground')
        fireEvent.click(uploadDocumentLink)
        expect(window.location.pathname).toBe('/knowledge-bases/1/documents/upload')
        const uploadBreadcrumb = await screen.findByRole('navigation', { name: 'breadcrumb' })
        expect(within(uploadBreadcrumb).getByRole('link', { name: '知识库详情' })).toHaveAttribute('href', '/knowledge-bases/1/documents')
        expect(within(uploadBreadcrumb).getByRole('link', { name: '导入数据' })).toHaveAttribute('aria-current', 'page')
        expect(screen.queryByRole('tablist', { name: '知识库内容' })).not.toBeInTheDocument()
        expect(screen.queryByRole('heading', { name: '上传文档' })).not.toBeInTheDocument()
        expect(screen.queryByText('添加到 张三')).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: '返回文档管理' })).not.toBeInTheDocument()
        expect(screen.getByRole('group', { name: '导入操作' })).toHaveClass('shrink-0')
        expect(screen.getByRole('button', { name: '完成' })).toBeDisabled()

        const fileInput = screen.getByLabelText('选择上传文档')
        expect(fileInput).toHaveAttribute('accept', expect.stringContaining('.pdf'))
        expect(fileInput).toHaveAttribute('accept', expect.stringContaining('.docx'))
        expect(fileInput).toHaveAttribute('accept', expect.stringContaining('.png'))

        fireEvent.change(fileInput, {
            target: { files: [new File(['course'], 'course.pdf', { type: 'application/pdf' })] },
        })

        expect(screen.getByText('course.pdf')).toBeInTheDocument()
        const lengthStrategy = screen.getByRole('radio', { name: /长度切分/ })
        fireEvent.click(lengthStrategy)
        expect(lengthStrategy).toHaveAttribute('aria-checked', 'true')
        fireEvent.change(screen.getByLabelText('切片长度'), { target: { value: '800' } })
        fireEvent.change(screen.getByLabelText('重叠长度'), { target: { value: '80' } })
        fireEvent.click(screen.getByRole('button', { name: '完成' }))

        expect(await screen.findByRole('searchbox', { name: '搜索文档名称' })).toBeInTheDocument()
        expect(window.location.pathname).toBe('/knowledge-bases/1/documents')
        expect(await screen.findByRole('link', { name: 'course.pdf' })).toBeInTheDocument()
        expect(screen.getByText('文档导入完成')).toBeInTheDocument()
        expect(screen.getByText('处理完成')).toBeInTheDocument()
        expect(screen.getByRole('row', { name: /course\.pdf.*长度切分/ })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: '切分文档' })).not.toBeInTheDocument()
        expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/documents\/2\/process$/), expect.objectContaining({ method: 'POST' }))
        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringMatching(/documents\/2\/vectorize$/),
            expect.objectContaining({ method: 'POST' })
        )

        fireEvent.click(screen.getByRole('link', { name: 'course.pdf' }))
        expect(`${window.location.pathname}${window.location.search}`).toBe('/knowledge-bases/1/chunks?documentId=2')
        const tabs = await screen.findByRole('tablist', { name: '知识库内容' })
        expect(within(tabs).getByRole('tab', { name: '切片管理' })).toHaveAttribute('aria-selected', 'true')
    })

    it('文档列表支持确认后删除文档及关联切片', async () => {
        mockDocuments = [initialDocument]
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/knowledge-bases/1/documents')
        render(<App />)

        expect(await screen.findByRole('link', { name: '成绩资料.md' })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '删除成绩资料.md' }))

        const dialog = screen.getByRole('dialog')
        expect(within(dialog).getByRole('heading', { name: '删除文档' })).toBeInTheDocument()
        fireEvent.click(within(dialog).getByRole('button', { name: '确认删除' }))

        await waitFor(() => expect(screen.queryByRole('link', { name: '成绩资料.md' })).not.toBeInTheDocument())
        expect(screen.getByText('文档已删除')).toBeInTheDocument()
        expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/documents\/1$/), expect.objectContaining({ method: 'DELETE' }))
    })

    it('切片页使用列表布局并支持文档筛选、搜索和删除', async () => {
        mockDocuments = [initialDocument, { ...initialDocument, id: 2, name: '课程资料.md' }]
        mockChunks.push({
            ...initialChunk,
            id: 12,
            documentId: 2,
            sourceName: '课程资料.md',
            content: '另一个文档的切片内容',
        })
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/knowledge-bases/1/chunks')
        render(<App />)

        const searchInput = await screen.findByRole('textbox', { name: '搜索切片 ID' })
        const documentSelect = screen.getByRole('combobox', { name: '筛选文档' })
        expect(documentSelect).toHaveTextContent('全部文档')
        expect(await screen.findByText('共 2 个切片')).toBeInTheDocument()
        expect(screen.getByRole('list', { name: '切片列表' })).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto')
        expect(screen.queryByLabelText('卡片视图')).not.toBeInTheDocument()
        expect(screen.queryByLabelText('表格视图')).not.toBeInTheDocument()

        fireEvent.change(searchInput, { target: { value: '不存在' } })
        expect(screen.getByText('未找到匹配的切片')).toBeInTheDocument()

        fireEvent.change(searchInput, { target: { value: '' } })
        expect(await screen.findByText(/学生姓名: 张三/)).toBeInTheDocument()

        fireEvent.keyDown(documentSelect, { key: 'ArrowDown' })
        fireEvent.click(await screen.findByRole('option', { name: '课程资料.md' }))
        expect(screen.getByText('共 1 个切片')).toBeInTheDocument()
        expect(screen.getByText('另一个文档的切片内容')).toBeInTheDocument()
        expect(screen.queryByText(/学生姓名: 张三/)).not.toBeInTheDocument()

        const enabledSwitch = screen.getByRole('switch', { name: '启用切片 12' })
        expect(enabledSwitch).toBeChecked()
        expect(enabledSwitch.parentElement?.parentElement).toHaveClass('sm:opacity-0')
        fireEvent.click(enabledSwitch)
        await waitFor(() => expect(enabledSwitch).not.toBeChecked())
        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringMatching(/chunks\/12\/enabled$/),
            expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ enabled: false }) })
        )

        fireEvent.click(screen.getByRole('button', { name: '删除切片 12' }))
        const dialog = screen.getByRole('dialog')
        fireEvent.click(within(dialog).getByRole('button', { name: '确认删除' }))

        await waitFor(() => expect(screen.queryByText('另一个文档的切片内容')).not.toBeInTheDocument())
        expect(screen.getByText('切片已删除')).toBeInTheDocument()
        expect(screen.getByText('共 0 个切片')).toBeInTheDocument()
        expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/chunks\/12$/), expect.objectContaining({ method: 'DELETE' }))
    })

    it('检索调试页支持添加知识库、调整参数并展示真实接口结果', async () => {
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/debug')
        render(<App />)

        expect(await screen.findByText('添加需要参与检索的知识库')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '检索' })).toBeDisabled()
        const queryInput = screen.getByLabelText('检索内容')
        expect(queryInput).toHaveValue('')
        fireEvent.click(screen.getByRole('button', { name: '添加' }))
        const knowledgeBaseDialog = screen.getByRole('dialog')
        fireEvent.click(within(knowledgeBaseDialog).getByRole('button', { name: /张三/ }))
        fireEvent.click(within(knowledgeBaseDialog).getByRole('button', { name: '添加所选知识库' }))
        expect(screen.getByText('权重 1.0')).toBeInTheDocument()

        const topKInput = screen.getByLabelText('最大召回数量', { selector: 'input' })
        fireEvent.change(topKInput, { target: { value: '3' } })
        expect(topKInput).toHaveValue(3)

        const rerankSwitch = screen.getByRole('switch', { name: '混排模型' })
        expect(screen.queryByRole('combobox', { name: '选择混排模型' })).not.toBeInTheDocument()
        fireEvent.click(rerankSwitch)
        expect(rerankSwitch).toBeChecked()
        expect(screen.getByRole('combobox', { name: '选择混排模型' })).toBeEnabled()
        expect(screen.getByText('豆包 Remark Rerank')).toBeInTheDocument()

        fireEvent.change(queryInput, { target: { value: '张三 成绩是多少？' } })
        fireEvent.click(screen.getByRole('button', { name: '检索' }))
        expect(await screen.findByText(/学生姓名: 张三/)).toBeInTheDocument()
        expect(screen.getByText('相似度 0.99')).toBeInTheDocument()
        expect(screen.getByText('检索完成')).toBeInTheDocument()
        const retrievalRequest = fetchMock.mock.calls.find(
            ([input, init]) => String(input).endsWith('/api/retrieval/search') && init?.method === 'POST'
        )
        expect(JSON.parse(String(retrievalRequest?.[1]?.body))).toEqual({
            query: '张三 成绩是多少？',
            knowledgeBases: [{ knowledgeBaseId: 1, weight: 1 }],
            topK: 3,
            minScore: 0,
            denseWeight: 0.5,
            rerank: true,
            rerankModel: 'doubao-rerank',
        })

        fireEvent.click(screen.getByRole('button', { name: '创建服务' }))
        expect(screen.getByRole('heading', { name: '创建服务调用' })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '确认创建' }))
        await waitFor(() =>
            expect(fetchMock).toHaveBeenCalledWith('/api/service-calls/svc-1/api-keys', expect.objectContaining({ method: 'POST' }))
        )

        const createServiceRequest = fetchMock.mock.calls.find(
            ([input, init]) => String(input).endsWith('/api/service-calls') && init?.method === 'POST'
        )
        expect(JSON.parse(String(createServiceRequest?.[1]?.body))).toEqual({
            capability: 'retrieval',
            name: '知识检索服务',
            description: '提供多知识库检索能力',
            config: {
                knowledgeBases: [{ knowledgeBaseId: 1, weight: 1 }],
                topK: 3,
                minScore: 0,
                denseWeight: 0.5,
                rerank: true,
                rerankModel: 'doubao-rerank',
            },
        })

        fireEvent.click(screen.getByRole('button', { name: '查看服务 知识检索服务' }))
        expect(screen.getByRole('heading', { name: '服务详情' })).toBeInTheDocument()
        expect(screen.getByText('/api/service-calls/svc-1/retrieval')).toBeInTheDocument()
        expect(screen.getAllByText('mk_test_key')).toHaveLength(2)

        fireEvent.click(screen.getByRole('button', { name: '创建 API Key' }))
        const apiKeyDialog = screen.getAllByRole('dialog').at(-1)
        expect(apiKeyDialog).toBeDefined()
        fireEvent.change(within(apiKeyDialog!).getByLabelText('API Key 名称'), { target: { value: '移动端' } })
        fireEvent.click(within(apiKeyDialog!).getByRole('button', { name: '确认创建' }))
        await waitFor(() =>
            expect(
                fetchMock.mock.calls.filter(([input, init]) => String(input).endsWith('/api-keys') && init?.method === 'POST')
            ).toHaveLength(2)
        )
        expect(screen.getByRole('button', { name: '查看 API Key 移动端' })).toBeInTheDocument()
        expect(screen.getAllByText('mk_test_key_2')).toHaveLength(2)

        fireEvent.click(screen.getByRole('button', { name: '关闭' }))
    })

    it('刷新检索调试页后恢复已选择的知识库', async () => {
        localStorage.setItem('token', 'mock-token')
        localStorage.setItem('username', 'demo-user')
        window.history.pushState({}, '', '/debug')
        const firstRender = render(<App />)

        await screen.findByText('添加需要参与检索的知识库')
        fireEvent.click(screen.getByRole('button', { name: '添加' }))
        const dialog = screen.getByRole('dialog')
        fireEvent.click(within(dialog).getByRole('button', { name: /张三/ }))
        fireEvent.click(within(dialog).getByRole('button', { name: '添加所选知识库' }))
        expect(screen.getByText('权重 1.0')).toBeInTheDocument()

        firstRender.unmount()
        render(<App />)

        expect(await screen.findByText('权重 1.0')).toBeInTheDocument()
        expect(screen.getByText('(1/15)')).toBeInTheDocument()
        fireEvent.change(screen.getByLabelText('检索内容'), { target: { value: '张三 成绩是多少？' } })
        expect(screen.getByRole('button', { name: '检索' })).toBeEnabled()
    })

    it('服务调用达到五个后禁止继续创建', async () => {
        mockServiceCalls = Array.from({ length: 5 }, (_, index) => ({
            id: `svc-${index + 1}`,
            capability: 'retrieval',
            name: `检索服务 ${index + 1}`,
            description: null,
            config: {},
            apiKeys: [],
            createdAt: '2026-08-03T08:00:00.000Z',
            updatedAt: '2026-08-03T08:00:00.000Z',
        }))
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/debug')
        render(<App />)

        expect(await screen.findByText(/5\/5/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '创建服务' })).toBeDisabled()
    })

    it('知识问答页检索所选知识库并展示模型回答与引用资料', async () => {
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/qa')
        render(<App />)

        expect(screen.getByRole('heading', { name: '知识问答' })).toBeInTheDocument()
        expect(await screen.findByText('添加需要参与检索的知识库')).toBeInTheDocument()
        expect(screen.getByText('开始知识问答')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: '知识问答' })).toHaveAttribute('data-active', 'true')

        fireEvent.click(screen.getByRole('button', { name: '添加' }))
        const knowledgeBaseDialog = screen.getByRole('dialog')
        fireEvent.click(within(knowledgeBaseDialog).getByRole('button', { name: /张三/ }))
        fireEvent.click(within(knowledgeBaseDialog).getByRole('button', { name: '添加所选知识库' }))
        expect(screen.getByText('权重 1.0')).toBeInTheDocument()

        const topKInput = screen.getByLabelText('最大召回数量', { selector: 'input' })
        fireEvent.change(topKInput, { target: { value: '5' } })
        expect(topKInput).toHaveValue(5)

        const rerankSwitch = screen.getByRole('switch', { name: '混排模型' })
        expect(screen.queryByRole('combobox', { name: '选择混排模型' })).not.toBeInTheDocument()
        fireEvent.click(rerankSwitch)
        expect(screen.getByRole('combobox', { name: '选择混排模型' })).toBeInTheDocument()
        expect(screen.getByText('豆包 Remark Rerank')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '创建服务' }))
        const dialog = screen.getByRole('dialog')
        expect(within(dialog).getByLabelText('服务调用名称')).toHaveValue('知识问答服务')
        fireEvent.click(within(dialog).getByRole('button', { name: '确认创建' }))
        await waitFor(() =>
            expect(fetchMock).toHaveBeenCalledWith('/api/service-calls/svc-1/api-keys', expect.objectContaining({ method: 'POST' }))
        )

        const createServiceRequest = fetchMock.mock.calls.find(
            ([input, init]) => String(input).endsWith('/api/service-calls') && init?.method === 'POST'
        )
        expect(JSON.parse(String(createServiceRequest?.[1]?.body))).toEqual({
            capability: 'knowledge_qa',
            name: '知识问答服务',
            description: '提供知识库问答能力',
            config: {
                knowledgeBases: [{ knowledgeBaseId: 1, weight: 1 }],
                topK: 5,
                minScore: 0,
                denseWeight: 0.5,
                rerank: true,
                rerankModel: 'doubao-rerank',
            },
        })

        fireEvent.click(screen.getByRole('button', { name: 'API 调用' }))
        expect(screen.getByRole('heading', { name: '服务详情' })).toBeInTheDocument()
        expect(screen.getByText('/api/service-calls/svc-1/chat/stream')).toBeInTheDocument()
        expect(screen.getAllByText('mk_test_key')).toHaveLength(2)
        fireEvent.click(screen.getByRole('button', { name: '关闭' }))

        const questionInput = screen.getByRole('textbox', { name: '提问内容' })
        fireEvent.change(questionInput, { target: { value: '张三 的成绩是多少？' } })
        fireEvent.keyDown(questionInput, { key: 'Enter', code: 'Enter' })

        expect(screen.getAllByText('张三 的成绩是多少？')).toHaveLength(2)
        expect(await screen.findByText('张三 的成绩是 100 分。')).toBeInTheDocument()
        expect(screen.getByText('知识库搜索')).toBeInTheDocument()
        expect(screen.getByText('命中 1 条')).toBeInTheDocument()
        expect(screen.getByText('深度思考')).toBeInTheDocument()
        fireEvent.click(screen.getByText('知识库搜索'))
        expect(screen.getByText('检索结果（1）')).toBeInTheDocument()
        fireEvent.click(screen.getByText('深度思考'))
        expect(screen.getByText('先定位成绩资料，再核对学员姓名和成绩字段。')).toBeInTheDocument()
        expect(screen.getByText('耗时：8.57s')).toBeInTheDocument()
        expect(screen.getByText('输入 Tokens：1706')).toBeInTheDocument()
        expect(screen.getByText('输出 Tokens：444')).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '展开成绩资料.md' }))
        expect(screen.getByText(/学生姓名: 张三/)).toBeInTheDocument()

        const knowledgeQaRequest = fetchMock.mock.calls.find(
            ([input, init]) => String(input).endsWith('/api/knowledge-qa/chat/stream') && init?.method === 'POST'
        )
        expect(JSON.parse(String(knowledgeQaRequest?.[1]?.body))).toEqual({
            query: '张三 的成绩是多少？',
            knowledgeBases: [{ knowledgeBaseId: 1, weight: 1 }],
            topK: 5,
            minScore: 0,
            denseWeight: 0.5,
            rerank: true,
            rerankModel: 'doubao-rerank',
        })
    })
})
