import type { KnowledgeQaInput, KnowledgeQaResponse, KnowledgeQaStreamEvent } from '@zzx-rag-ai/contracts'

import { apiRequest, ApiRequestError, apiStream } from './api'

export const askKnowledgeBase = (input: KnowledgeQaInput): Promise<KnowledgeQaResponse> =>
    apiRequest('/knowledge-qa/chat', {
        method: 'POST',
        body: JSON.stringify(input),
    })

const parseEvent = (block: string): KnowledgeQaStreamEvent | null => {
    const data = block
        .split('\n')
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trimStart())
        .join('\n')
    if (!data) {
        return null
    }
    return JSON.parse(data) as KnowledgeQaStreamEvent
}

export async function streamKnowledgeBase(
    input: KnowledgeQaInput,
    onEvent: (event: KnowledgeQaStreamEvent) => void,
    signal?: AbortSignal
): Promise<void> {
    const response = await apiStream('/knowledge-qa/chat/stream', {
        method: 'POST',
        body: JSON.stringify(input),
        ...(signal ? { signal } : {}),
    })
    const reader = response.body?.getReader()
    if (!reader) {
        throw new ApiRequestError('知识问答服务未返回流式内容', response.status)
    }

    const decoder = new TextDecoder()
    let buffer = ''
    while (true) {
        const { done, value } = await reader.read()
        buffer = (buffer + decoder.decode(value, { stream: !done })).replaceAll('\r\n', '\n')

        const blocks = buffer.split('\n\n')
        buffer = blocks.pop() ?? ''
        for (const block of blocks) {
            const event = parseEvent(block)
            if (event) {
                onEvent(event)
            }
        }

        if (done) {
            break
        }
    }

    const finalEvent = parseEvent(buffer)
    if (finalEvent) {
        onEvent(finalEvent)
    }
}
