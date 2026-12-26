import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { ApiKeyEntity } from '../../entities/api-key.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { ServiceCallEntity } from '../../entities/service-call.entity.js'
import { KnowledgeQaModule } from '../knowledge-qa/knowledge-qa.module.js'
import { RetrievalModule } from '../retrieval/retrieval.module.js'
import { ServiceCallApiController, ServiceCallController } from './service-call.controller.js'
import { ServiceCallService } from './service-call.service.js'

@Module({
    imports: [TypeOrmModule.forFeature([ServiceCallEntity, ApiKeyEntity, KnowledgeBaseEntity]), RetrievalModule, KnowledgeQaModule],
    controllers: [ServiceCallController, ServiceCallApiController],
    providers: [ServiceCallService],
})
export class ServiceCallModule {}
