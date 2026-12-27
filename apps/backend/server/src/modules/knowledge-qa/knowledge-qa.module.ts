import { Module } from '@nestjs/common'

import { AiEngineModule } from '../ai-engine/ai-engine.module.js'
import { RetrievalModule } from '../retrieval/retrieval.module.js'
import { KnowledgeQaController } from './knowledge-qa.controller.js'
import { KnowledgeQaService } from './knowledge-qa.service.js'

/** 知识问答模块：检索 + 对话的组合能力，同时导出服务供对外 API 复用 */
@Module({
    imports: [AiEngineModule, RetrievalModule], // 分别提供 ChatEngine 与召回能力
    controllers: [KnowledgeQaController],
    providers: [KnowledgeQaService],
    exports: [KnowledgeQaService], // 服务调用模块会复用它处理问答类能力
})
export class KnowledgeQaModule {}
