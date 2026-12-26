import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator'

export class ServiceChatRequestDto {
    @IsString()
    @MinLength(1)
    @MaxLength(1500)
    message!: string

    @IsOptional()
    @IsString()
    @MinLength(1)
    @MaxLength(1500)
    query?: string

    @IsOptional()
    @IsString()
    @MinLength(1)
    @MaxLength(100)
    conversationId?: string
}
