import { Module } from '@nestjs/common'

import { EmailService } from './email.service.js'

/** 邮件模块：只导出 EmailService，由需要发信的模块（如用户注册）自行引入 */
@Module({
    providers: [EmailService],
    exports: [EmailService],
})
export class EmailModule {}
