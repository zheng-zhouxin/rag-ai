import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { UserEntity } from '../../entities/user.entity.js'
import { EmailModule } from '../email/email.module.js'
import { UserController } from './user.controller.js'
import { UserService } from './user.service.js'

/** 用户模块：注册入口 + 用户查询能力（AuthModule 依赖导出的 UserService） */
@Module({
    imports: [TypeOrmModule.forFeature([UserEntity]), EmailModule], // 注册仓储与发信能力，供 UserService 注入
    controllers: [UserController],
    providers: [UserService],
    exports: [UserService], // 供认证模块复用，避免重复实现查询逻辑
})
export class UserModule {}
