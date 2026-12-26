import { Type } from 'class-transformer'
import {
    ArrayMaxSize,
    ArrayMinSize,
    ArrayUnique,
    IsArray,
    IsBoolean,
    IsInt,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    MinLength,
    ValidateNested,
} from 'class-validator'

export class RetrievalKnowledgeBaseDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    knowledgeBaseId!: number

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0.1)
    @Max(1)
    weight!: number
}

export class RetrievalConfigDto {
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(15)
    @ArrayUnique(item => (item as RetrievalKnowledgeBaseDto).knowledgeBaseId)
    @ValidateNested({ each: true })
    @Type(() => RetrievalKnowledgeBaseDto)
    knowledgeBases!: RetrievalKnowledgeBaseDto[]

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(50)
    topK = 10

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @Max(1)
    minScore = 0

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @Max(1)
    denseWeight = 0.5

    @IsOptional()
    @IsBoolean()
    rerank = false

    @IsOptional()
    @IsString()
    @MaxLength(100)
    rerankModel?: string
}

export class RetrievalSearchDto extends RetrievalConfigDto {
    @IsString()
    @MinLength(1)
    @MaxLength(1500)
    query!: string
}
