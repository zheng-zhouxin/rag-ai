import { IsString, Length } from 'class-validator'

/** 邮箱验证接口的查询参数：token 由验证邮件中的链接携带 */
export class VerifyEmailQueryDto {
    @IsString()
    @Length(1, 64, { message: '缺少验证令牌' })
    token!: string
}
