import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import type { AuthUser } from '@zzx-rag-ai/contracts'
import { Strategy } from 'passport-local'

import { AuthService } from './auth.service.js'

/** 本地账号密码策略：给 LocalAuthGuard 提供校验实现 */
@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
    constructor(@Inject(AuthService) private readonly authService: AuthService) {
        super() // 默认取请求体的 username / password 字段
    }

    /** 校验账号密码；失败统一抛 401，不区分「用户不存在」与「密码错误」 */
    async validate(username: string, password: string): Promise<AuthUser> {
        const user = await this.authService.validateUser(username, password)
        if (!user) {
            throw new UnauthorizedException('用户名或密码错误')
        }
        return user
    }
}
