import { Inject, Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import type { AuthUser, LoginResponse } from '@zzx-rag-ai/contracts'
import { compare } from 'bcryptjs'

import { UserService } from '../user/user.service.js'

@Injectable()
export class AuthService {
    constructor(
        @Inject(JwtService)
        private readonly jwtService: JwtService,
        @Inject(UserService)
        private readonly userService: UserService
    ) {}

    /**
     * 校验账号密码，供 passport local 策略调用
     * 成功返回脱敏后的用户信息，失败统一返回 null（不区分用户不存在与密码错误，避免枚举用户名）
     */
    async validateUser(username: string, password: string): Promise<AuthUser | null> {
        // passport 会把请求体原值透传进来，先做类型防御，避免 bcrypt 收到非字符串而抛错
        if (typeof username !== 'string' || typeof password !== 'string') {
            return null
        }

        // findForAuthentication 会用 addSelect 取回 select: false 的 passwordHash
        const user = await this.userService.findForAuthentication(username)
        if (!user || !(await compare(password, user.passwordHash))) {
            return null
        }
        return { id: user.id, username: user.username }
    }

    /**
     * 签发 JWT 并返回登录结果
     * token 放在响应体 data.access_token 中，有效期由 AuthModule 注册 JwtModule 时配置
     */
    async login(user: AuthUser): Promise<LoginResponse> {
        return {
            data: {
                // sub 为 JWT 标准主体声明，JwtStrategy 依赖它识别用户
                access_token: await this.jwtService.signAsync({ sub: user.id, username: user.username }),
                user,
            },
            success: true,
        }
    }
}
