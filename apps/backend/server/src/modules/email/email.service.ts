import { Inject, Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import nodemailer, { type Transporter } from 'nodemailer'

import { renderVerifyEmailHtml, VERIFY_EMAIL_SUBJECT } from './templates/verify-email.template.js'

/** 未配置 APP_URL 时的默认前端地址，保证本地开发能拼出可点击的验证链接 */
const DEFAULT_APP_URL = 'http://localhost:5173'

/**
 * 邮件服务：基于 nodemailer 发送模板邮件。
 * SMTP 参数全部走环境变量，缺任意一项就不创建传输器，改为把验证链接打到日志，避免本地开发被邮件配置卡住。
 */
@Injectable()
export class EmailService {
    private readonly logger = new Logger(EmailService.name)
    private readonly transporter: Transporter | null
    private readonly fromName: string
    private readonly fromAddress: string
    private readonly appUrl: string
    private readonly overrideTo: string | null

    constructor(@Inject(ConfigService) config: ConfigService) {
        const host = config.get<string>('SMTP_HOST')
        const user = config.get<string>('SMTP_USER')
        const pass = config.get<string>('SMTP_PASSWORD')
        const fromName = config.get<string>('MAIL_FROM_NAME', '知识库')

        this.transporter =
            host && user && pass
                ? nodemailer.createTransport({
                      host,
                      port: Number(config.get('SMTP_PORT', 465)),
                      secure: config.get('SMTP_SECURE', 'true') === 'true', // 465 端口走 SSL，587 端口需改为 false
                      auth: { user, pass },
                  })
                : null
        this.fromAddress = config.get<string>('MAIL_FROM_ADDRESS', user ?? '')
        this.fromName = fromName
        this.appUrl = config.get<string>('APP_URL', DEFAULT_APP_URL)
        // 空字符串同样视为未配置，避免把邮件发往空地址
        this.overrideTo = config.get<string>('EMAIL_OVERRIDE_TO') || null
    }

    /**
     * 发送邮箱验证邮件。
     * 未配置 SMTP 时只记录验证链接并正常返回，让注册流程在本地也能走通。
     * @param to 收件邮箱
     * @param token 验证令牌，拼进前端验证页的查询参数
     */
    async sendVerifyEmail(to: string, token: string): Promise<void> {
        const verifyUrl = `${this.appUrl}/account/verify?token=${encodeURIComponent(token)}`

        if (!this.transporter) {
            this.logger.warn(`未配置 SMTP，已跳过邮件发送。${to} 的验证链接：${verifyUrl}`)
            return
        }

        // 开发环境可通过 EMAIL_OVERRIDE_TO 把所有邮件收拢到同一个测试邮箱
        const recipient = this.overrideTo ?? to
        await this.transporter.sendMail({
            from: `${this.fromName} <${this.fromAddress}>`,
            to: recipient,
            subject: VERIFY_EMAIL_SUBJECT,
            html: renderVerifyEmailHtml({ email: to, verifyUrl }),
        })
        this.logger.log(`验证邮件已发送：${to}${this.overrideTo ? `（已重定向到 ${recipient}）` : ''}`)
    }
}
