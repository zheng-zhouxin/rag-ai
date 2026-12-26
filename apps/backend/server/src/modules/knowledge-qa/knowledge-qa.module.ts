import { Module } from '@nestjs/common'

import { AiEngineModule } from '../ai-engine/ai-engine.module.js'
import { RetrievalModule } from '../retrieval/retrieval.module.js'
import { KnowledgeQaController } from './knowledge-qa.controller.js'
import { KnowledgeQaService } from './knowledge-qa.service.js'

@Module({
    imports: [AiEngineModule, RetrievalModule],
    controllers: [KnowledgeQaController],
    providers: [KnowledgeQaService],
    exports: [KnowledgeQaService],
})
export class KnowledgeQaModule {}
