import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { useCallback, useEffect, useState } from 'react'

import type { SelectedKnowledgeBase } from '../components/workspace/KnowledgeBaseSelector'
import { getStoredUsername } from '../lib/auth-session'
import { ApiRequestError } from '../services/api'
import { listKnowledgeBases } from '../services/knowledge-bases'

// 缓存键带上命名空间与当前用户名，使不同页面、不同账号的选择互不覆盖
const getStorageKey = (namespace: string) => `zzx-rag-ai:${namespace}:knowledge-bases:${getStoredUsername() || 'current-user'}`

// 接口异常优先透传后端文案，其余异常给出通用兜底提示
const getErrorMessage = (error: unknown) => (error instanceof ApiRequestError ? error.message : '请求失败，请稍后重试')

/** 读取并校验本地缓存的选择结果：非法条目忽略，重复 id 去重，最多保留 15 个 */
const readSelected = (namespace: string) => {
    try {
        const value = JSON.parse(localStorage.getItem(getStorageKey(namespace)) ?? '[]') as unknown
        // 缓存可能被手动改坏或来自旧版本格式，非数组一律视为无选择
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
            // 权重区间 0.1~1 需与后端召回权重取值范围保持一致
            if (!Number.isInteger(knowledgeBaseId) || typeof weight !== 'number' || weight < 0.1 || weight > 1) {
                continue
            }
            // 按首次出现的顺序去重，保留用户原有的勾选次序
            const id = knowledgeBaseId as number
            if (!ids.has(id)) {
                selected.push({ knowledgeBaseId: id, weight })
                ids.add(id)
            }
            // 超出上限后不再累积，与页面最多可选数量对齐
            if (selected.length === 15) {
                break
            }
        }
        return selected
    } catch {
        // JSON 解析失败说明缓存已损坏，直接回退为空选择
        return []
    }
}

// 只持久化 id 与权重，不缓存知识库详情，避免页面读到过期的名称与统计
const persistSelected = (namespace: string, selected: SelectedKnowledgeBase[]) => {
    localStorage.setItem(
        getStorageKey(namespace),
        JSON.stringify(selected.map(item => ({ knowledgeBaseId: item.knowledgeBase.id, weight: item.weight })))
    )
}

/** 管理可用于问答的知识库列表与用户勾选结果，勾选结果按命名空间持久化到 localStorage */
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
            // 以接口数据为准做交集：已删除或失去权限的知识库自动从选择中剔除
            const restored = readSelected(namespace).flatMap(saved => {
                const knowledgeBase = response.data.find(item => item.id === saved.knowledgeBaseId)
                return knowledgeBase ? [{ knowledgeBase, weight: saved.weight }] : []
            })
            setKnowledgeBases(response.data)
            setSelectedKnowledgeBases(restored)
            // 回写一次，清理掉缓存中已失效的条目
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
            // 选中即落盘，刷新页面后仍能恢复上次的选择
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
        // 包一层 void，避免把 Promise 直接交给点击等事件回调
        reloadKnowledgeBases: () => void loadKnowledgeBases(),
    }
}
