import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator'

/** 签发 API Key 的请求体：只需要一个便于识别的名称 */
export class CreateApiKeyDto {
    @IsOptional() // 不传时用默认名称，降低调用成本
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name = '默认 API Key'
}
