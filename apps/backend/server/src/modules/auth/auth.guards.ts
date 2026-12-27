import { Injectable } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'

/** 账号密码守卫：触发 local 策略完成用户名密码校验 */
@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {}

/** 登录态守卫：校验 Bearer token，通过后把用户写入 request.user */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
