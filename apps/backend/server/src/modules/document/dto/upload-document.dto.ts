import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator'

// 与 ai-engine 的 ChunkStrategy 保持一致的可选值，避免引入运行时不必要依赖
const strategies = ['intelligent', 'length', 'page', 'heading'] as const

/** 切片策略的字面量联合类型，供 DTO 字段与控制器复用 */
export type UploadStrategy = (typeof strategies)[number]

/** 上传文档的附加参数：都以 multipart 表单字段提交，全部可选 */
export class UploadDocumentDto {
    @IsOptional()
    @IsIn(strategies)
    strategy: UploadStrategy = 'intelligent' // 默认智能切分，适配大多数文档

    @IsOptional()
    @Type(() => Number) // 表单字段都是字符串，需显式转成数字
    @IsInt()
    @Min(100) // 过小的切片会丢失语义
    @Max(4000)
    chunkSize = 1000

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(3999) // 上限比 chunkSize 上限小 1，业务层还会再校验一次「重叠 < 长度」
    chunkOverlap = 100
}
