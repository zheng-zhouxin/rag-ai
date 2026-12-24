import { Controller, Get } from '@nestjs/common'

export type HealthResponse = {
    name: 'zzx-rag-ai'
    status: 'ok'
    version: '0.1.0'
}

@Controller('health')
export class AppController {
    @Get()
    getHealth(): HealthResponse {
        return {
            name: 'zzx-rag-ai',
            status: 'ok',
            version: '0.1.0',
        }
    }
}
