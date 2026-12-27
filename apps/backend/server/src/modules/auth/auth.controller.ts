import { Body, Controller, Get, Inject, Post, Request, UseGuards } from '@nestjs/common'
import type { AuthUser, CurrentUserResponse, LoginResponse, LogoutResponse } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard, LocalAuthGuard } from './auth.guards.js'
import { AuthService } from './auth.service.js'
import { LoginDto } from './dto/login.dto.js'

/** 受保护路由的请求对象：守卫校验通过后会把用户信息挂在 user 上 */
type AuthenticatedRequest = {
    user: AuthUser // 当前登录用户（脱敏后的公开信息）
}

/**
 * 认证接口：登录、登出、获取当前用户。
 * 凭证校验交给 Passport 策略，控制器只负责路由与返回结构。
 */
@Controller()
export class AuthController {
    constructor(@Inject(AuthService) private readonly authService: AuthService) {}

    /** 账号密码登录：校验由 LocalAuthGuard 完成，这里只负责签发 token */
    @UseGuards(LocalAuthGuard)
    @Post('auth/login')
    login(@Request() request: AuthenticatedRequest, @Body() body: LoginDto): Promise<LoginResponse> {
        void body // 凭证已被守卫消费，DTO 仅用于声明参数校验规则
        return this.authService.login(request.user)
    }

    /** 登出：JWT 无状态，服务端不维护会话，前端丢弃 token 即可 */
    @UseGuards(JwtAuthGuard)
    @Post('auth/logout')
    logout(): LogoutResponse {
        return { success: true }
    }

    /** 获取当前登录用户，供前端刷新页面后恢复登录态 */
    @UseGuards(JwtAuthGuard)
    @Get('currentUser')
    currentUser(@Request() request: AuthenticatedRequest): CurrentUserResponse {
        return { data: request.user, success: true }
    }
}
