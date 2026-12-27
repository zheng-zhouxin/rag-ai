import { Type } from 'class-transformer'
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator'

import { RetrievalConfigDto } from '../../retrieval/dto/retrieval-search.dto.js'

/** 新建服务调用的请求体：能力类型 + 名称描述 + 检索配置 */
export class CreateServiceCallDto {
    @IsIn(['retrieval', 'knowledge_qa']) // 目前仅支持检索与知识问答两种能力
    capability!: 'retrieval' | 'knowledge_qa'

    @IsString()
    @IsNotEmpty() // 不允许空白名称
    @MaxLength(100)
    name!: string

    @IsOptional()
    @IsString()
    @MaxLength(500)
    description?: string

    @ValidateNested() // 复用检索配置的校验规则，避免两套口径
    @Type(() => RetrievalConfigDto)
    config!: RetrievalConfigDto
}
