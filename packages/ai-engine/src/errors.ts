/** AI 引擎统一错误类型，便于上层区分「业务可读错误」与框架异常 */
export class AiEngineError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options) // options 用于透传 cause，保留原始异常堆栈
        this.name = 'AiEngineError'
    }
}
