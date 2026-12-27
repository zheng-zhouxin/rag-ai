import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

/** 对外问答接口的请求体：兼容 message / query 两种问题字段命名 */
export class ServiceChatRequestDto {
    @IsString()
    @MinLength(1) // 主问题字段，必填
    @MaxLength(1500)
    message!: string

    @IsOptional()
    @IsString()
    @MinLength(1)
    @MaxLength(1500)
    query?: string // 兼容字段，存在时优先使用

    @IsOptional()
    @IsString()
    @MinLength(1)
    @MaxLength(100)
    conversationId?: string // 调用方自带会话 id，不传则由服务端生成
}
