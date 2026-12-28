import type { KnowledgeQaInput, KnowledgeQaResponse, KnowledgeQaStreamEvent } from '@zzx-rag-ai/contracts'

import { apiRequest, ApiRequestError, apiStream } from './api'

/** 非流式问答（POST /knowledge-qa/chat）：先检索再生成，一次性返回完整回答、引用来源与生效的检索参数 */
export const askKnowledgeBase = (input: KnowledgeQaInput): Promise<KnowledgeQaResponse> =>
    apiRequest('/knowledge-qa/chat', {
        method: 'POST',
        body: JSON.stringify(input),
    })

/**
 * 解析单个 SSE 事件块，兼容一个事件内出现多行 `data:` 的写法。
 * @param block 从流中按空行切出的单段文本
 * @returns 解析后的事件对象；块内不含 data 字段时返回 null
 */
const parseEvent = (block: string): KnowledgeQaStreamEvent | null => {
    // 去掉每行 `data:` 前缀（含冒号共 5 个字符）后按行拼回原始 JSON 文本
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

/**
 * 流式问答（POST /knowledge-qa/chat/stream，SSE）：解析服务端推送的事件并逐个回调。
 * 事件顺序为 retrieval（检索来源）→ reasoning_delta / answer_delta（增量文本）→ done 或 error。
 * @param input 检索与问答参数，与检索接口一致
 * @param onEvent 每收到一个完整事件回调一次，文本累积由调用方自行处理
 * @param signal 可选取消信号，用于用户中止或组件卸载时断开连接
 * @returns 流读取完毕后 resolve；HTTP 失败或缺少可读流时 reject
 */
export async function streamKnowledgeBase(
    input: KnowledgeQaInput,
    onEvent: (event: KnowledgeQaStreamEvent) => void,
    signal?: AbortSignal
): Promise<void> {
    const response = await apiStream('/knowledge-qa/chat/stream', {
        method: 'POST',
        body: JSON.stringify(input),
        // 仅在调用方传入时附加，避免把 undefined 作为 fetch 选项传下去
        ...(signal ? { signal } : {}),
    })
    const reader = response.body?.getReader()
    if (!reader) {
        // 浏览器未拿到可读流（如响应被中间层整体缓冲），无法继续消费事件
        throw new ApiRequestError('知识问答服务未返回流式内容', response.status)
    }

    const decoder = new TextDecoder()
    let buffer = ''
    while (true) {
        const { done, value } = await reader.read()
        // done 时不再保留解码器内部残余字节，最后一块数据需一次性解出；同时统一换行符便于按空行切分
        buffer = (buffer + decoder.decode(value, { stream: !done })).replaceAll('\r\n', '\n')

        // 事件以空行分隔；末尾那段可能还没收全，留在 buffer 等下一块数据补齐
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

    // 收尾：缓冲区里可能还剩一个未以空行结尾的事件，需补解析一次
    const finalEvent = parseEvent(buffer)
    if (finalEvent) {
        onEvent(finalEvent)
    }
}
