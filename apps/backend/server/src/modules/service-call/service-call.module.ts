import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { ApiKeyEntity } from '../../entities/api-key.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { ServiceCallEntity } from '../../entities/service-call.entity.js'
import { KnowledgeQaModule } from '../knowledge-qa/knowledge-qa.module.js'
import { RetrievalModule } from '../retrieval/retrieval.module.js'
import { ServiceCallApiController, ServiceCallController } from './service-call.controller.js'
import { ServiceCallService } from './service-call.service.js'

/** 服务调用模块：管理端（登录态）与调用端（API Key）两套控制器共用同一服务 */
@Module({
    imports: [
        // 知识库仓储用于校验配置中的知识库归属
        TypeOrmModule.forFeature([ServiceCallEntity, ApiKeyEntity, KnowledgeBaseEntity]),
        RetrievalModule, // 提供检索能力
        KnowledgeQaModule, // 提供问答能力
    ],
    controllers: [ServiceCallController, ServiceCallApiController],
    providers: [ServiceCallService],
})
export class ServiceCallModule {}
