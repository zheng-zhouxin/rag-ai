import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { App } from '../src/App'

describe('App', () => {
    beforeEach(() => {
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

    it('登录后打开 Docs 风格工作台与知识库空态', () => {
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        expect(window.location.pathname).toBe('/knowledge-bases')
        expect(screen.getByRole('link', { name: '知识库首页' })).toBeInTheDocument()
        expect(screen.getByRole('heading', { name: '知识库' })).toBeInTheDocument()
        expect(screen.getByText('暂无知识库')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: '知识库' })).toHaveAttribute('data-active', 'true')
    })

    it('工作台基础导航切换通用空态并更新当前项', () => {
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        fireEvent.click(screen.getByRole('link', { name: '文档管理' }))

        expect(window.location.pathname).toBe('/documents')
        expect(screen.getByRole('heading', { name: '文档管理' })).toBeInTheDocument()
        expect(screen.getByText('暂无文档')).toBeInTheDocument()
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

        expect(screen.queryByRole('link', { name: '文档管理' })).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: '展开侧栏' }))
        fireEvent.click(await screen.findByRole('link', { name: '文档管理' }))

        expect(window.location.pathname).toBe('/documents')
        expect(screen.getByRole('heading', { name: '文档管理' })).toBeInTheDocument()
        expect(screen.queryByRole('link', { name: '文档管理' })).not.toBeInTheDocument()
    })

    it('退出登录清理 token 并保留当前工作台回跳地址', () => {
        localStorage.setItem('token', 'mock-token')
        localStorage.setItem('username', 'demo-user')
        window.history.pushState({}, '', '/chunks')
        render(<App />)

        fireEvent.click(screen.getByRole('button', { name: '退出登录' }))

        expect(localStorage.getItem('token')).toBeNull()
        expect(localStorage.getItem('username')).toBeNull()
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

        expect(await screen.findByText('暂无知识库')).toBeInTheDocument()
        expect(screen.getByText('demo-user')).toBeInTheDocument()
        expect(window.location.pathname).toBe('/knowledge-bases')
        expect(localStorage.getItem('token')).toBe('mock-token')
        expect(localStorage.getItem('username')).toBe('demo-user')
    })
})
