import { Transform } from 'class-transformer'
import { IsOptional, IsString, Length, MaxLength } from 'class-validator'

export class UpdateKnowledgeBaseDto {
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsOptional()
    @IsString()
    @Length(1, 100)
    name?: string

    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    description?: string
}
