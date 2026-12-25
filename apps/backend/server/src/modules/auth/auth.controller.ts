import { Body, Controller, Get, Inject, Post, Request, UseGuards } from '@nestjs/common'
import type { AuthUser, CurrentUserResponse, LoginResponse, LogoutResponse } from '@zzx-rag-ai/contracts'

import { JwtAuthGuard, LocalAuthGuard } from './auth.guards.js'
import { AuthService } from './auth.service.js'
import { LoginDto } from './dto/login.dto.js'

type AuthenticatedRequest = {
    user: AuthUser
}

@Controller()
export class AuthController {
    constructor(@Inject(AuthService) private readonly authService: AuthService) {}

    @UseGuards(LocalAuthGuard)
    @Post('auth/login')
    login(@Request() request: AuthenticatedRequest, @Body() body: LoginDto): Promise<LoginResponse> {
        void body
        return this.authService.login(request.user)
    }

    @UseGuards(JwtAuthGuard)
    @Post('auth/logout')
    logout(): LogoutResponse {
        return { success: true }
    }

    @UseGuards(JwtAuthGuard)
    @Get('currentUser')
    currentUser(@Request() request: AuthenticatedRequest): CurrentUserResponse {
        return { data: request.user, success: true }
    }
}
