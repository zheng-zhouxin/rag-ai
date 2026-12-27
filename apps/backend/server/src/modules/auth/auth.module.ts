import { Module } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'

import { UserModule } from '../user/user.module.js'
import { AuthController } from './auth.controller.js'
import { JwtAuthGuard, LocalAuthGuard } from './auth.guards.js'
import { AuthService } from './auth.service.js'
import { JwtStrategy } from './jwt.strategy.js'
import { LocalStrategy } from './local.strategy.js'

/** 认证模块：装配 Passport 策略、JWT 签发配置与用户查询能力 */
@Module({
    imports: [
        PassportModule, // 提供 Passport 策略注册与 AuthGuard 基类
        JwtModule.registerAsync({
            inject: [ConfigService],
            // 异步读取配置，保证进程启动时环境变量已加载
            useFactory: (config: ConfigService) => ({
                secret: config.getOrThrow<string>('JWT_SECRET'), // 缺少密钥直接启动失败，避免用默认值裸奔
                signOptions: { expiresIn: Number(config.get('JWT_EXPIRES_IN_SECONDS', 86400)) }, // 默认 24 小时过期
            }),
        }),
        UserModule, // 复用 UserService 做账号查询与校验
    ],
    controllers: [AuthController],
    providers: [AuthService, LocalStrategy, JwtStrategy, LocalAuthGuard, JwtAuthGuard],
})
export class AuthModule {}
