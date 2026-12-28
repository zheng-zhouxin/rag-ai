import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import type { AuthUser } from '@zzx-rag-ai/contracts'
import { Strategy } from 'passport-local'

import { AuthService } from './auth.service.js'

/** 本地账号密码策略：给 LocalAuthGuard 提供校验实现，账号字段取请求体的 account */
@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
    constructor(@Inject(AuthService) private readonly authService: AuthService) {
        super({ usernameField: 'account' }) // 默认取 username，这里取统一的 account（邮箱或用户名）
    }

    /** 校验账号密码；失败统一抛 401，不区分「账号不存在」与「密码错误」 */
    async validate(account: string, password: string): Promise<AuthUser> {
        const user = await this.authService.validateUser(account, password)
        if (!user) {
            throw new UnauthorizedException('邮箱/用户名或密码错误')
        }
        return user
    }
}
