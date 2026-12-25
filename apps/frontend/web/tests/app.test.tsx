import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { App } from '../src/App'
import { currentUser } from '../src/services/auth'

const fetchMock = vi.fn<typeof fetch>()

const jsonResponse = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })

const initialKnowledgeBase = {
    id: 1,
    name: '张三',
    description: '学生成绩知识库',
    documentCount: 0,
    chunkCount: 0,
    createdAt: '2026-08-03T08:00:00.000Z',
    updatedAt: '2026-08-03T08:00:00.000Z',
}

describe('App', () => {
    beforeEach(() => {
        fetchMock.mockReset()
        fetchMock.mockImplementation(async (input, init) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
            const method = init?.method ?? 'GET'
            const requestBody = init?.body ? (JSON.parse(String(init.body)) as Record<string, string>) : undefined

            if (url.endsWith('/api/user/register') && requestBody) {
                return jsonResponse({ data: { id: 1, username: requestBody.username }, success: true })
            }
            if (url.endsWith('/api/auth/login') && requestBody) {
                return jsonResponse({
                    data: {
                        access_token: 'test-access-token',
                        user: { id: 1, username: requestBody.username },
                    },
                    success: true,
                })
            }
            if (url.endsWith('/api/auth/logout')) {
                return jsonResponse({ success: true })
            }
            if (url.endsWith('/api/currentUser')) {
                return jsonResponse({ data: { id: 1, username: 'demo-user' }, success: true })
            }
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
        expect(screen.getByRole('heading', { name: '妙码知识库' })).toBeInTheDocument()
        expect(screen.getByText('“让每一份知识都可检索，让每一次回答都有依据”')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
    })

    it('登录后打开 Docs 风格工作台并加载当前用户的知识库', async () => {
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        expect(window.location.pathname).toBe('/knowledge-bases')
        expect(screen.getByRole('link', { name: '妙码知识库首页' })).toBeInTheDocument()
        expect(screen.getByRole('heading', { name: '知识库' })).toBeInTheDocument()
        expect(await screen.findByText('学生成绩知识库')).toBeInTheDocument()
        expect(screen.getByText('共 1 个知识库')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: '知识库' })).toHaveAttribute('data-active', 'true')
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

        fireEvent.click(await screen.findByRole('link', { name: '文档管理' }))

        expect(window.location.pathname).toBe('/knowledge-bases/1/documents')
        expect(await screen.findByRole('heading', { name: '张三 · 文档管理' })).toBeInTheDocument()
        expect(screen.getByText(/当前知识库：/)).toHaveTextContent('当前知识库：张三')
        expect(screen.getByRole('link', { name: '文档管理' })).toHaveAttribute('data-active', 'true')
        expect(screen.getByRole('link', { name: '知识库' })).toHaveAttribute('data-active', 'false')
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

        expect(screen.queryByRole('link', { name: '切片管理' })).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '展开侧栏' }))
        fireEvent.click(await screen.findByRole('link', { name: '切片管理' }))

        expect(window.location.pathname).toBe('/chunks')
        expect(screen.getByRole('heading', { name: '切片管理' })).toBeInTheDocument()
        expect(screen.queryByRole('link', { name: '切片管理' })).not.toBeInTheDocument()
    })

    it('退出登录清理 token 并保留当前工作台回跳地址', () => {
        localStorage.setItem('token', 'mock-token')
        localStorage.setItem('username', 'demo-user')
        window.history.pushState({}, '', '/chunks')
        render(<App />)

        fireEvent.click(screen.getByRole('button', { name: '退出登录' }))

        expect(localStorage.getItem('token')).toBeNull()
        expect(localStorage.getItem('username')).toBeNull()
        const logoutRequest = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/api/auth/logout'))
        expect((logoutRequest?.[1]?.headers as Headers).get('Authorization')).toBe('Bearer mock-token')
        expect(window.location.pathname).toBe('/account/login')
        expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/chunks')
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

    it('注册提交保留表单值并显示 Docs 风格反馈', async () => {
        window.history.pushState({}, '', '/account/login')
        render(<App />)

        fireEvent.click(screen.getByRole('button', { name: '注册' }))
        fireEvent.change(screen.getByLabelText('用户名'), { target: { value: 'demo-user' } })
        fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'demo-password' } })
        fireEvent.click(screen.getByRole('button', { name: '注册' }))

        expect(await screen.findByText('注册成功，请前往登录')).toBeInTheDocument()
        expect(screen.getByLabelText('用户名')).toHaveValue('demo-user')
        expect(screen.getByLabelText('密码')).toHaveValue('demo-password')
    })

    it('登录提交写入本地 token 并进入工作台', async () => {
        window.history.pushState({}, '', '/account/login')
        render(<App />)

        fireEvent.change(screen.getByLabelText('用户名'), { target: { value: 'demo-user' } })
        fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'demo-password' } })
        fireEvent.click(screen.getByRole('button', { name: '登录' }))

        expect(await screen.findByText('学生成绩知识库')).toBeInTheDocument()
        expect(screen.getByText('demo-user')).toBeInTheDocument()
        expect(window.location.pathname).toBe('/knowledge-bases')
        expect(localStorage.getItem('token')).toBe('test-access-token')
        expect(localStorage.getItem('username')).toBe('demo-user')
    })

    it('登录失败时展示后端错误且不创建会话', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized', message: '用户名或密码错误', statusCode: 401 }, 401))
        window.history.pushState({}, '', '/account/login')
        render(<App />)

        fireEvent.change(screen.getByLabelText('用户名'), { target: { value: 'demo-user' } })
        fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'wrong-password' } })
        fireEvent.click(screen.getByRole('button', { name: '登录' }))

        expect(await screen.findByText('用户名或密码错误')).toBeInTheDocument()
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

    it('文档页支持名称搜索、文件选择、切分策略和切片跳转', () => {
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/knowledge-bases/1/documents')
        render(<App />)

        const searchInput = screen.getByRole('searchbox', { name: '搜索文档名称' })
        fireEvent.change(searchInput, { target: { value: 'missing' } })
        expect(screen.getByText('暂无匹配的文档')).toBeInTheDocument()

        fireEvent.change(searchInput, { target: { value: '' } })

        const fileInput = screen.getByLabelText('选择上传文档')
        expect(fileInput).toHaveAttribute('accept', expect.stringContaining('.pdf'))
        expect(fileInput).toHaveAttribute('accept', expect.stringContaining('.docx'))
        expect(fileInput).toHaveAttribute('accept', expect.stringContaining('.png'))

        fireEvent.change(fileInput, {
            target: { files: [new File(['course'], 'course.pdf', { type: 'application/pdf' })] },
        })
        expect(screen.getByRole('link', { name: 'course.pdf' })).toBeInTheDocument()
        expect(screen.getByText('文档已添加')).toBeInTheDocument()

        const courseRow = screen.getByRole('row', { name: /course\.pdf/ })
        fireEvent.click(within(courseRow).getByRole('button', { name: '切分文档' }))
        const splitDialog = screen.getByRole('dialog')
        expect(screen.queryByRole('combobox', { name: '切分策略' })).not.toBeInTheDocument()
        expect(screen.getByText('根据语义和段落结构自动识别内容边界，适合大多数混合格式文档。')).toBeInTheDocument()
        expect(screen.getByText('按固定字符数或 Token 长度拆分，便于控制片段大小和召回范围。')).toBeInTheDocument()
        expect(screen.getByText('按 PDF 或文档页码拆分，适合需要保留页面上下文的资料。')).toBeInTheDocument()
        expect(screen.getByText('识别标题层级并按章节组织内容，适合规范的 Markdown 或技术文档。')).toBeInTheDocument()
        const headingStrategy = within(splitDialog).getByRole('radio', { name: /标题切分/ })
        fireEvent.click(headingStrategy)
        expect(headingStrategy).toHaveAttribute('aria-checked', 'true')
        fireEvent.click(within(splitDialog).getByRole('button', { name: '开始切分' }))
        expect(screen.getByRole('row', { name: /course\.pdf.*标题切分/ })).toBeInTheDocument()
        expect(screen.getByText('文档切分完成')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('link', { name: 'course.pdf' }))
        expect(window.location.pathname).toBe('/chunks')
        expect(screen.getByRole('heading', { name: '切片管理' })).toBeInTheDocument()
    })

    it('切片页支持搜索、视图切换和本地新增', () => {
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/chunks')
        render(<App />)

        const searchInput = screen.getByRole('textbox', { name: '搜索切片 ID' })
        fireEvent.change(searchInput, { target: { value: 'doc-1-1' } })
        expect(screen.getByText(/学生姓名: alice/)).toBeInTheDocument()
        expect(screen.queryByText(/学生姓名: 张三/)).not.toBeInTheDocument()

        expect(screen.queryByRole('combobox', { name: '切片策略' })).not.toBeInTheDocument()

        fireEvent.change(searchInput, { target: { value: '' } })
        fireEvent.click(screen.getByLabelText('表格视图'))
        expect(screen.getByRole('columnheader', { name: '字符数' })).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '新增切片' }))
        const dialog = screen.getByRole('dialog')
        fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
        expect(within(dialog).getByRole('alert')).toHaveTextContent('请输入切片内容')

        fireEvent.change(within(dialog).getByLabelText('切片内容'), { target: { value: '课程名称: RAG 实战' } })
        fireEvent.click(within(dialog).getByRole('button', { name: '保存' }))
        expect(screen.getByText('课程名称: RAG 实战')).toBeInTheDocument()
        expect(screen.getByText('切片新增成功')).toBeInTheDocument()
    })

    it('检索调试页支持参数调整并展示静态结果', () => {
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/debug')
        render(<App />)

        const topKInput = screen.getByLabelText('结果返回数量', { selector: 'input' })
        fireEvent.change(topKInput, { target: { value: '3' } })
        expect(topKInput).toHaveValue(3)

        const rerankSwitch = screen.getByRole('switch', { name: '混排模型' })
        expect(screen.queryByRole('combobox', { name: '选择混排模型' })).not.toBeInTheDocument()
        fireEvent.click(rerankSwitch)
        expect(rerankSwitch).toBeChecked()
        expect(screen.getByRole('combobox', { name: '选择混排模型' })).toBeEnabled()
        expect(screen.getByText('豆包 Remark Rerank')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '检索' }))
        expect(screen.getByText(/学生姓名: 张三/)).toBeInTheDocument()
        expect(screen.getByText('相似度 0.99')).toBeInTheDocument()
        expect(screen.getByText('检索完成')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '创建服务' }))
        expect(screen.getByRole('heading', { name: '创建服务调用' })).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '确认创建' }))
        expect(screen.getByText('服务调用创建成功')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'API 调用' }))
        expect(screen.getByRole('heading', { name: 'API 调用' })).toBeInTheDocument()
        expect(screen.getByText('/api/service-calls/knowledge-retrieval/search')).toBeInTheDocument()
        expect(screen.getByText('rag_demo_key')).toBeInTheDocument()
    })

    it('知识问答页按聊天消息列表展示并支持本地提问', () => {
        localStorage.setItem('token', 'mock-token')
        window.history.pushState({}, '', '/qa')
        render(<App />)

        expect(screen.getByRole('heading', { name: '知识问答' })).toBeInTheDocument()
        expect(screen.getByText('根据知识库中的 student.csv，张三 的成绩是 100 分。')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: '知识问答' })).toHaveAttribute('data-active', 'true')

        const rerankSwitch = screen.getByRole('switch', { name: '混排模型' })
        expect(screen.queryByRole('combobox', { name: '选择混排模型' })).not.toBeInTheDocument()
        fireEvent.click(rerankSwitch)
        expect(screen.getByRole('combobox', { name: '选择混排模型' })).toBeInTheDocument()
        expect(screen.getByText('豆包 Remark Rerank')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: '创建服务' }))
        const dialog = screen.getByRole('dialog')
        expect(within(dialog).getByLabelText('服务调用名称')).toHaveValue('知识问答服务')
        fireEvent.click(within(dialog).getByRole('button', { name: '确认创建' }))
        fireEvent.click(screen.getByRole('button', { name: 'API 调用' }))
        expect(screen.getByText('/api/service-calls/knowledge-qa/chat')).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '关闭' }))

        fireEvent.change(screen.getByRole('textbox', { name: '提问内容' }), { target: { value: 'alice 的成绩是多少？' } })
        fireEvent.click(screen.getByRole('button', { name: '发送问题' }))

        expect(screen.getByText('alice 的成绩是多少？')).toBeInTheDocument()
        expect(screen.getByText('我会根据当前知识库中的文档检索相关内容，并返回可追溯的回答。')).toBeInTheDocument()
    })
})
