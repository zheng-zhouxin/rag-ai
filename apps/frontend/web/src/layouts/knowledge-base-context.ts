import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { useOutletContext } from 'react-router-dom'

export type KnowledgeBaseOutletContext = {
    knowledgeBase: KnowledgeBase
}

export const useKnowledgeBaseContext = () => useOutletContext<KnowledgeBaseOutletContext>()
