import { Inject, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import type { AuthUser } from '@zzx-rag-ai/contracts'
import { ExtractJwt, Strategy } from 'passport-jwt'

import { UserService } from '../user/user.service.js'

type JwtPayload = {
    sub: number
    username: string
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        @Inject(ConfigService)
        config: ConfigService,
        @Inject(UserService)
        private readonly userService: UserService
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
        })
    }

    validate(payload: JwtPayload): Promise<AuthUser> {
        return this.userService.findPublicById(payload.sub)
    }
}
