import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { useCallback, useEffect, useState } from 'react'

import type { SelectedKnowledgeBase } from '../components/workspace/KnowledgeBaseSelector'
import { getStoredUsername } from '../lib/auth-session'
import { ApiRequestError } from '../services/api'
import { listKnowledgeBases } from '../services/knowledge-bases'

const getStorageKey = (namespace: string) => `zzx-rag-ai:${namespace}:knowledge-bases:${getStoredUsername() || 'current-user'}`

const getErrorMessage = (error: unknown) => (error instanceof ApiRequestError ? error.message : '请求失败，请稍后重试')

const readSelected = (namespace: string) => {
    try {
        const value = JSON.parse(localStorage.getItem(getStorageKey(namespace)) ?? '[]') as unknown
        if (!Array.isArray(value)) {
            return []
        }

        const selected: Array<{ knowledgeBaseId: number; weight: number }> = []
        const ids = new Set<number>()
        for (const item of value) {
            if (!item || typeof item !== 'object') {
                continue
            }
            const { knowledgeBaseId, weight } = item as { knowledgeBaseId?: unknown; weight?: unknown }
            if (!Number.isInteger(knowledgeBaseId) || typeof weight !== 'number' || weight < 0.1 || weight > 1) {
                continue
            }
            const id = knowledgeBaseId as number
            if (!ids.has(id)) {
                selected.push({ knowledgeBaseId: id, weight })
                ids.add(id)
            }
            if (selected.length === 15) {
                break
            }
        }
        return selected
    } catch {
        return []
    }
}

const persistSelected = (namespace: string, selected: SelectedKnowledgeBase[]) => {
    localStorage.setItem(
        getStorageKey(namespace),
        JSON.stringify(selected.map(item => ({ knowledgeBaseId: item.knowledgeBase.id, weight: item.weight })))
    )
}

export function useKnowledgeBaseSelection(namespace: string) {
    const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([])
    const [selectedKnowledgeBases, setSelectedKnowledgeBases] = useState<SelectedKnowledgeBase[]>([])
    const [knowledgeBasesLoading, setKnowledgeBasesLoading] = useState(true)
    const [knowledgeBasesError, setKnowledgeBasesError] = useState('')

    const loadKnowledgeBases = useCallback(async () => {
        setKnowledgeBasesLoading(true)
        setKnowledgeBasesError('')
        try {
            const response = await listKnowledgeBases()
            const restored = readSelected(namespace).flatMap(saved => {
                const knowledgeBase = response.data.find(item => item.id === saved.knowledgeBaseId)
                return knowledgeBase ? [{ knowledgeBase, weight: saved.weight }] : []
            })
            setKnowledgeBases(response.data)
            setSelectedKnowledgeBases(restored)
            persistSelected(namespace, restored)
        } catch (error) {
            setKnowledgeBasesError(getErrorMessage(error))
        } finally {
            setKnowledgeBasesLoading(false)
        }
    }, [namespace])

    useEffect(() => {
        void loadKnowledgeBases()
    }, [loadKnowledgeBases])

    const updateSelectedKnowledgeBases = useCallback(
        (selected: SelectedKnowledgeBase[]) => {
            setSelectedKnowledgeBases(selected)
            persistSelected(namespace, selected)
        },
        [namespace]
    )

    return {
        knowledgeBases,
        selectedKnowledgeBases,
        knowledgeBasesLoading,
        knowledgeBasesError,
        updateSelectedKnowledgeBases,
        reloadKnowledgeBases: () => void loadKnowledgeBases(),
    }
}
