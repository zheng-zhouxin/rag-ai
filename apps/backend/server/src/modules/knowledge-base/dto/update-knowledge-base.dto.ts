import { Transform } from 'class-transformer'
import { IsOptional, IsString, Length, MaxLength } from 'class-validator'

/** 更新知识库请求体：字段全部可选，只更新传了的项 */
export class UpdateKnowledgeBaseDto {
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) // 裁剪首尾空白，避免重名绕过唯一约束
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
