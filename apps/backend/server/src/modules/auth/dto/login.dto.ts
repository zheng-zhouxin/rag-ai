import { IsString, Length } from 'class-validator'

/** 登录请求体：账号可填邮箱或用户名，由 UserService 同时匹配两列 */
export class LoginDto {
    @IsString()
    @Length(1, 255, { message: '请输入邮箱或用户名' })
    account!: string

    @IsString()
    @Length(1, 72, { message: '请输入密码' }) // 上限 72 是 bcrypt 能完整参与运算的最大字节数
    password!: string
}
