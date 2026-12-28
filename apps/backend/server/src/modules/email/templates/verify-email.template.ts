/** 验证邮件模板参数 */
type VerifyEmailTemplateInput = {
    email: string // 收件邮箱，展示在正文中便于核对
    verifyUrl: string // 完整验证链接，点击后由前端携带 token 调接口
}

/** 邮件主题，发信与模板标题共用，避免两处文案不一致 */
export const VERIFY_EMAIL_SUBJECT = '验证您的邮箱 - 知识库'

/**
 * 渲染邮件外壳：统一头部、底部版权与外联样式。
 * 邮件客户端对 <style> 支持有限，这里保留内联在 head 中的写法并避免依赖外部资源。
 */
function renderLayout(content: string): string {
    const year = new Date().getFullYear()
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${VERIFY_EMAIL_SUBJECT}</title>
    <style>
        body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5; line-height: 1.6; }
        .email-wrapper { max-width: 600px; margin: 40px auto; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1); }
        .email-header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; }
        .email-header h1 { margin: 0; color: #ffffff; font-size: 24px; font-weight: 600; }
        .email-body { padding: 40px 30px; color: #333333; }
        .email-body h2 { margin-top: 0; font-size: 20px; color: #333333; }
        .email-body p { margin: 16px 0; font-size: 15px; }
        .btn { display: inline-block; padding: 12px 28px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff !important; text-decoration: none; border-radius: 6px; font-weight: 500; margin: 20px 0; }
        .code { background-color: #f5f5f5; padding: 12px 16px; border-radius: 4px; font-family: 'Monaco', 'Consolas', monospace; font-size: 13px; word-break: break-all; color: #666666; }
        .email-footer { padding: 20px 30px; background-color: #f9f9f9; text-align: center; font-size: 12px; color: #999999; }
    </style>
</head>
<body>
    <div class="email-wrapper">
        <div class="email-header">
            <h1>知识库</h1>
        </div>
        <div class="email-body">${content}</div>
        <div class="email-footer">
            <p>如果您没有进行此操作，请忽略此邮件。</p>
            <p>&copy; ${year} All rights reserved.</p>
        </div>
    </div>
</body>
</html>`
}

/** 生成邮箱验证邮件正文，链接同时以按钮与纯文本两种形式给出，兼容不支持按钮的客户端 */
export function renderVerifyEmailHtml({ email, verifyUrl }: VerifyEmailTemplateInput): string {
    const content = `<h2>欢迎加入知识库！</h2>
<p>您好 ${email}，</p>
<p>感谢您注册知识库。请点击下方按钮验证您的邮箱地址：</p>
<a href="${verifyUrl}" class="btn">验证邮箱</a>
<p>如果按钮无法点击，请复制以下链接到浏览器打开：</p>
<p class="code">${verifyUrl}</p>
<p>此验证链接将在 <strong>24 小时</strong> 后过期，请尽快完成验证。</p>`

    return renderLayout(content)
}
