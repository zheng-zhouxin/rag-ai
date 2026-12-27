import 'reflect-metadata'
import 'dotenv/config'

import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'

import { AppModule } from './app.module.js'

// 未配置 PORT 时的默认监听端口
const DEFAULT_PORT = 3000

/** 应用启动入口：装配全局前缀、跨域、参数校验后开始监听端口 */
const bootstrap = async () => {
    // 按 AppModule 的依赖图创建 Nest 应用实例
    const app = await NestFactory.create(AppModule)
    // 跨域白名单按逗号分隔解析；未配置时放开所有来源，便于本地联调
    const corsOrigins = process.env.CORS_ORIGIN?.split(',')
        .map(origin => origin.trim())
        .filter(Boolean)

    app.setGlobalPrefix('api') // 所有路由统一加 /api 前缀
    app.enableCors({ origin: corsOrigins?.length ? corsOrigins : true })
    app.useGlobalPipes(
        new ValidationPipe({
            forbidNonWhitelisted: true, // 请求体出现 DTO 未声明的字段直接返回 400
            transform: true, // 按 DTO 类型做转换，如路径参数转数字
            whitelist: true, // 自动剔除 DTO 未声明的字段
        })
    )
    app.enableShutdownHooks() // 监听退出信号，触发连接池等资源的优雅关闭

    await app.listen(Number(process.env.PORT) || DEFAULT_PORT)
}

void bootstrap()
