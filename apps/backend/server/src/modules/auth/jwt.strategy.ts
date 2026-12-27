import { Inject, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import type { AuthUser } from '@zzx-rag-ai/contracts'
import { ExtractJwt, Strategy } from 'passport-jwt'

import { UserService } from '../user/user.service.js'

/** JWT 载荷结构：签发时写入，校验时读回 */
type JwtPayload = {
    sub: number // 用户 id，校验通过后据此回查用户
    username: string // 用户名，便于日志排查
}

/** JWT 策略：从 Authorization 头解出身份，供 JwtAuthGuard 使用 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        @Inject(ConfigService)
        config: ConfigService,
        @Inject(UserService)
        private readonly userService: UserService
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), // 只认 Bearer 形式的请求头
            ignoreExpiration: false, // 过期 token 直接拒绝
            secretOrKey: config.getOrThrow<string>('JWT_SECRET'), // 与签发端共用同一密钥，缺失则启动失败
        })
    }

    /** 验签通过后回查用户：以数据库为准，用户被删除时整条请求判为未登录 */
    validate(payload: JwtPayload): Promise<AuthUser> {
        return this.userService.findPublicById(payload.sub)
    }
}
