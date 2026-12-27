import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'

import { AppController } from './app.controller.js'
import { AuthModule } from './modules/auth/auth.module.js'
import { DocumentModule } from './modules/document/document.module.js'
import { KnowledgeBaseModule } from './modules/knowledge-base/knowledge-base.module.js'
import { KnowledgeQaModule } from './modules/knowledge-qa/knowledge-qa.module.js'
import { RetrievalModule } from './modules/retrieval/retrieval.module.js'
import { ServiceCallModule } from './modules/service-call/service-call.module.js'
import { UserModule } from './modules/user/user.module.js'

/** 根模块：集中装配配置、数据库连接与各业务模块 */
@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }), // 全局配置，任意模块可直接注入 ConfigService
        TypeOrmModule.forRootAsync({
            inject: [ConfigService],
            // 数据库连接参数支持环境变量覆盖，未配置时落到本地默认值
            useFactory: (config: ConfigService) => ({
                type: 'postgres',
                host: config.get('DATABASE_HOST', '127.0.0.1'),
                port: Number(config.get('DATABASE_PORT', 5432)),
                username: config.get('DATABASE_USER', 'postgres'),
                password: config.get('DATABASE_PASSWORD', 'postgres'),
                database: config.get('DATABASE_NAME', 'zzx_rag'),
                autoLoadEntities: true, // 由各模块 forFeature 注册的实体自动纳入
                synchronize: config.get('DATABASE_SYNCHRONIZE', 'true') === 'true', // 仅开发期建表用，生产应关闭改为迁移
            }),
        }),
        UserModule,
        AuthModule,
        KnowledgeBaseModule,
        DocumentModule,
        RetrievalModule,
        KnowledgeQaModule,
        ServiceCallModule,
    ],
    controllers: [AppController],
})
export class AppModule {}
