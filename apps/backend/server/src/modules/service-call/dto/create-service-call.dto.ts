import { Type } from 'class-transformer'
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator'

import { RetrievalConfigDto } from '../../retrieval/dto/retrieval-search.dto.js'

export class CreateServiceCallDto {
    @IsIn(['retrieval', 'knowledge_qa'])
    capability!: 'retrieval' | 'knowledge_qa'

    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    name!: string

    @IsOptional()
    @IsString()
    @MaxLength(500)
    description?: string

    @ValidateNested()
    @Type(() => RetrievalConfigDto)
    config!: RetrievalConfigDto
}
