import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'

import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { KnowledgeBaseController } from './knowledge-base.controller.js'
import { KnowledgeBaseService } from './knowledge-base.service.js'

/** 知识库模块：提供知识库增删改查，并导出服务供文档/检索模块校验归属 */
@Module({
    imports: [TypeOrmModule.forFeature([KnowledgeBaseEntity])],
    controllers: [KnowledgeBaseController],
    providers: [KnowledgeBaseService],
    exports: [KnowledgeBaseService], // 其他模块需要校验知识库是否属于当前用户
})
export class KnowledgeBaseModule {}
