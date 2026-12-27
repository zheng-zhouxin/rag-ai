import { IsString, Length } from 'class-validator'

/** 登录请求体：字段规则与注册保持一致，避免两端校验口径不一 */
export class LoginDto {
    @IsString()
    @Length(3, 50) // 与 users.username 字段长度一致
    username!: string

    @IsString()
    @Length(8, 72) // 上限 72 是 bcrypt 能完整参与运算的最大字节数
    password!: string
}
