import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator'

export class CreateApiKeyDto {
    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name = '默认 API Key'
}
