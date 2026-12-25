import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { useOutletContext } from 'react-router-dom'

import type { DocumentItem } from '../pages/documents/document-model'

export type KnowledgeBaseOutletContext = {
    knowledgeBase: KnowledgeBase
    documents: DocumentItem[]
    addDocument: (document: DocumentItem) => void
}

export const useKnowledgeBaseContext = () => useOutletContext<KnowledgeBaseOutletContext>()
