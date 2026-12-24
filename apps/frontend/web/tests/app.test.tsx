import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { App } from '../src/App'

describe('App', () => {
    beforeEach(() => {
        localStorage.clear()
        window.history.pushState({}, '', '/')
    })

    it('未登录访问工作台会进入 Docs 风格登录页', () => {
        render(<App />)

        expect(window.location.pathname).toBe('/account/login')
        expect(screen.getByRole('heading', { name: '知识库' })).toBeInTheDocument()
        expect(screen.getByText('“让每一份知识都可检索，让每一次回答都有依据”')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
    })

    it('登录后打开知识库占位页', () => {
        localStorage.setItem('token', 'mock-token')
        render(<App />)

        expect(window.location.pathname).toBe('/knowledge-bases')
        expect(screen.getByRole('heading', { name: '知识库' })).toBeInTheDocument()
        expect(screen.getByText('工作台开发中')).toBeInTheDocument()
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

        expect(await screen.findByText('工作台开发中')).toBeInTheDocument()
        expect(window.location.pathname).toBe('/knowledge-bases')
        expect(localStorage.getItem('token')).toBe('mock-token')
    })
})
