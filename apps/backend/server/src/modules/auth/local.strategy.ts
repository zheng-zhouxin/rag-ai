import { Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import type { AuthUser } from '@zzx-rag-ai/contracts'
import { Strategy } from 'passport-local'

import { AuthService } from './auth.service.js'

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
    constructor(@Inject(AuthService) private readonly authService: AuthService) {
        super()
    }

    async validate(username: string, password: string): Promise<AuthUser> {
        const user = await this.authService.validateUser(username, password)
        if (!user) {
            throw new UnauthorizedException('用户名或密码错误')
        }
        return user
    }
}
