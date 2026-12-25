import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator'

const strategies = ['intelligent', 'length', 'page', 'heading'] as const

export type UploadStrategy = (typeof strategies)[number]

export class UploadDocumentDto {
    @IsOptional()
    @IsIn(strategies)
    strategy: UploadStrategy = 'intelligent'

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(100)
    @Max(4000)
    chunkSize = 1000

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(3999)
    chunkOverlap = 100
}
