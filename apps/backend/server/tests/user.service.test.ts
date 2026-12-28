import { ConflictException } from '@nestjs/common'
import { compare } from 'bcryptjs'
import type { Repository } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { UserEntity } from '../src/entities/user.entity.js'
import type { EmailService } from '../src/modules/email/email.service.js'
import { UserService } from '../src/modules/user/user.service.js'

describe('UserService', () => {
    const findOneBy = vi.fn()
    const create = vi.fn((input: Partial<UserEntity>) => input as UserEntity)
    const save = vi.fn(async (user: UserEntity) => ({ ...user, id: 1 }) as UserEntity)
    const sendVerifyEmail = vi.fn(async () => undefined)
    const repository = { create, findOneBy, save } as unknown as Repository<UserEntity>
    const emailService = { sendVerifyEmail } as unknown as EmailService
    const userService = new UserService(repository, emailService)
    const credentials = { email: 'demo@example.com', username: 'demo-user', password: 'demo-password' }

    beforeEach(() => {
        findOneBy.mockReset()
        create.mockClear()
        save.mockClear()
        sendVerifyEmail.mockClear()
    })

    it('注册时只保存密码哈希、生成验证令牌并发送验证邮件', async () => {
        findOneBy.mockResolvedValue(null)

        await expect(userService.register(credentials)).resolves.toEqual({
            id: 1,
            username: 'demo-user',
            email: 'demo@example.com',
        })

        const savedUser = save.mock.calls[0]?.[0]
        expect(savedUser?.passwordHash).not.toBe('demo-password')
        expect(savedUser?.emailVerifiedAt).toBeNull()
        expect(savedUser?.verifyToken).toBeTruthy()
        expect(sendVerifyEmail).toHaveBeenCalledWith('demo@example.com', savedUser?.verifyToken)
        await expect(compare('demo-password', savedUser?.passwordHash ?? '')).resolves.toBe(true)
    })

    it('拒绝注册重复邮箱', async () => {
        findOneBy.mockResolvedValueOnce({ id: 1, email: 'demo@example.com' })

        await expect(userService.register(credentials)).rejects.toBeInstanceOf(ConflictException)
        expect(save).not.toHaveBeenCalled()
        expect(sendVerifyEmail).not.toHaveBeenCalled()
    })

    it('拒绝注册重复用户名', async () => {
        findOneBy.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1, username: 'demo-user' })

        await expect(userService.register(credentials)).rejects.toBeInstanceOf(ConflictException)
        expect(save).not.toHaveBeenCalled()
    })
})
