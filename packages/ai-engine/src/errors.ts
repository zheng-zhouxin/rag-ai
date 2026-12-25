export class AiEngineError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options)
        this.name = 'AiEngineError'
    }
}
