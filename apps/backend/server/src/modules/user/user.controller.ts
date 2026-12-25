import { Body, Controller, Inject, Post } from '@nestjs/common'
import type { RegisterResponse } from '@zzx-rag-ai/contracts'

import { RegisterUserDto } from './dto/register-user.dto.js'
import { UserService } from './user.service.js'

@Controller('user')
export class UserController {
    constructor(@Inject(UserService) private readonly userService: UserService) {}

    /**
     * POST /api/user/register
     * 注册接口：请求体经 RegisterUserDto 校验后交给 UserService 落库
     * 返回结构统一为 { data, success }，与前端共享的契约类型保持一致
     */
    @Post('register')
    async register(@Body() body: RegisterUserDto): Promise<RegisterResponse> {
        return { data: await this.userService.register(body), success: true }
    }
}
