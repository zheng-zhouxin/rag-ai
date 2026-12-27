import { IsNotEmpty, IsString, MaxLength } from 'class-validator'

/** 对外检索接口的请求体：调用方只需提供问题，检索参数由服务配置决定 */
export class ServiceRetrievalRequestDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(1500) // 与内部检索接口保持一致的长度上限
    query!: string
}
