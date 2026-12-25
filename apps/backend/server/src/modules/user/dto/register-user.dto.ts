import { IsString, Length, Matches } from 'class-validator'

// 注册接口的请求体结构，由全局 ValidationPipe 校验，多余字段会被拒绝
export class RegisterUserDto {
    // 用户名：3–50 个字符，仅允许字母、数字、下划线和连字符，且需在库中唯一
    @IsString()
    @Length(3, 50, { message: '用户名长度需要在 3 到 50 个字符之间' })
    @Matches(/^[a-zA-Z0-9_-]+$/, { message: '用户名只能包含字母、数字、下划线和连字符' })
    username!: string

    // 密码：8–72 个字符，72 为 bcrypt 的输入上限
    @IsString()
    @Length(8, 72, { message: '密码长度需要在 8 到 72 个字符之间' })
    password!: string
}
