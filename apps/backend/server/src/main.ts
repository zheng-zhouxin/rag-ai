import 'reflect-metadata'
import 'dotenv/config'

import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'

import { AppModule } from './app.module.js'

const DEFAULT_PORT = 3000

const bootstrap = async () => {
    const app = await NestFactory.create(AppModule)
    const corsOrigins = process.env.CORS_ORIGIN?.split(',')
        .map(origin => origin.trim())
        .filter(Boolean)

    app.setGlobalPrefix('api')
    app.enableCors({ origin: corsOrigins?.length ? corsOrigins : true })
    app.useGlobalPipes(
        new ValidationPipe({
            forbidNonWhitelisted: true,
            transform: true,
            whitelist: true,
        })
    )
    app.enableShutdownHooks()

    await app.listen(Number(process.env.PORT) || DEFAULT_PORT)
}

void bootstrap()
