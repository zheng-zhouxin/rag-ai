import { ConflictException } from '@nestjs/common'
import { compare } from 'bcryptjs'
import type { Repository } from 'typeorm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { UserEntity } from '../src/entities/user.entity.js'
import { UserService } from '../src/modules/user/user.service.js'

describe('UserService', () => {
    const findOneBy = vi.fn()
    const create = vi.fn((input: Partial<UserEntity>) => input as UserEntity)
    const save = vi.fn(async (user: UserEntity) => ({ ...user, id: 1 }) as UserEntity)
    const repository = { create, findOneBy, save } as unknown as Repository<UserEntity>
    const userService = new UserService(repository)

    beforeEach(() => {
        findOneBy.mockReset()
        create.mockClear()
        save.mockClear()
    })

    it('注册时只保存密码哈希并返回公开用户字段', async () => {
        findOneBy.mockResolvedValue(null)

        await expect(userService.register({ username: 'demo-user', password: 'demo-password' })).resolves.toEqual({
            id: 1,
            username: 'demo-user',
        })

        const savedUser = save.mock.calls[0]?.[0]
        expect(savedUser?.passwordHash).not.toBe('demo-password')
        await expect(compare('demo-password', savedUser?.passwordHash ?? '')).resolves.toBe(true)
    })

    it('拒绝注册重复用户名', async () => {
        findOneBy.mockResolvedValue({ id: 1, username: 'demo-user' })

        await expect(userService.register({ username: 'demo-user', password: 'demo-password' })).rejects.toBeInstanceOf(ConflictException)
        expect(save).not.toHaveBeenCalled()
    })
})
