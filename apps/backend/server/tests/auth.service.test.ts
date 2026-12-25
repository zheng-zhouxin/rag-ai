import type { JwtService } from '@nestjs/jwt'
import { hash } from 'bcryptjs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { UserEntity } from '../src/entities/user.entity.js'
import { AuthService } from '../src/modules/auth/auth.service.js'
import type { UserService } from '../src/modules/user/user.service.js'

describe('AuthService', () => {
    const findForAuthentication = vi.fn<(username: string) => Promise<UserEntity | null>>()
    const signAsync = vi.fn<(payload: object) => Promise<string>>()
    const userService = { findForAuthentication } as unknown as UserService
    const jwtService = { signAsync } as unknown as JwtService
    const authService = new AuthService(jwtService, userService)

    beforeEach(() => {
        findForAuthentication.mockReset()
        signAsync.mockReset()
    })

    it('使用哈希密码验证用户并移除密码字段', async () => {
        findForAuthentication.mockResolvedValue({
            id: 1,
            username: 'demo-user',
            passwordHash: await hash('demo-password', 4),
        } as UserEntity)

        await expect(authService.validateUser('demo-user', 'demo-password')).resolves.toEqual({
            id: 1,
            username: 'demo-user',
        })
        await expect(authService.validateUser('demo-user', 'wrong-password')).resolves.toBeNull()
    })

    it('为已验证用户签发 JWT 登录响应', async () => {
        signAsync.mockResolvedValue('signed-token')

        await expect(authService.login({ id: 1, username: 'demo-user' })).resolves.toEqual({
            data: {
                access_token: 'signed-token',
                user: { id: 1, username: 'demo-user' },
            },
            success: true,
        })
        expect(signAsync).toHaveBeenCalledWith({ sub: 1, username: 'demo-user' })
    })
})
