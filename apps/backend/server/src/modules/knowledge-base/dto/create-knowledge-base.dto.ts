import { Transform } from 'class-transformer'
import { IsOptional, IsString, Length, MaxLength } from 'class-validator'

/** 新建知识库请求体 */
export class CreateKnowledgeBaseDto {
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)) // 先裁剪再校验，避免纯空格通过
    @IsString()
    @Length(1, 100) // 与实体列长度一致
    name!: string

    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsOptional()
    @IsString()
    @MaxLength(1000) // 简介上限，避免超长文本占用列表带宽
    description?: string
}
