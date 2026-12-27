import { Controller, Get } from '@nestjs/common'

/** 健康检查响应结构，字段为字面量类型以便前端直接对齐 */
export type HealthResponse = {
    name: 'zzx-rag-ai' // 服务标识
    status: 'ok' // 固定为 ok，非 ok 视为异常
    version: '0.1.0' // 服务版本
}

/** 健康检查接口：供部署探针与联调时确认服务可用 */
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
