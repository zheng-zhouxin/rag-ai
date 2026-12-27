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

/** 参与检索的单个知识库及其权重 */
export class RetrievalKnowledgeBaseDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    knowledgeBaseId!: number // 知识库 id，归属由服务层再校验

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0.1) // 权重为 0 等于不参与，直接禁止
    @Max(1)
    weight!: number // 结果排序时的加权系数
}

/** 检索参数：被检索接口与保存的检索配置共用 */
export class RetrievalConfigDto {
    @IsArray()
    @ArrayMinSize(1) // 至少一个知识库
    @ArrayMaxSize(15)
    @ArrayUnique(item => (item as RetrievalKnowledgeBaseDto).knowledgeBaseId) // 同一知识库不允许重复配置
    @ValidateNested({ each: true })
    @Type(() => RetrievalKnowledgeBaseDto)
    knowledgeBases!: RetrievalKnowledgeBaseDto[]

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(50)
    topK = 10 // 最终返回条数上限

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @Max(1)
    minScore = 0 // 相似度下限，低于该值的命中被丢弃

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    @Max(1)
    denseWeight = 0.5 // 向量召回权重，为后续混合检索预留

    @IsOptional()
    @IsBoolean()
    rerank = false // 是否启用重排

    @IsOptional()
    @IsString()
    @MaxLength(100)
    rerankModel?: string // 指定重排模型，不传则用服务端默认
}

/** 一次检索请求：在通用参数上追加问题文本 */
export class RetrievalSearchDto extends RetrievalConfigDto {
    @IsString()
    @MinLength(1) // 空问题在服务层也会被拦，这里先做参数级校验
    @MaxLength(1500) // 限制长度，避免超长文本拖慢向量化
    query!: string
}
