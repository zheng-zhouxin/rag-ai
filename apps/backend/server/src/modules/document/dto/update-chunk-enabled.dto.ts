import { IsBoolean } from 'class-validator'

/** 启停切片的请求体：false 表示该切片不参与检索 */
export class UpdateChunkEnabledDto {
    @IsBoolean()
    enabled!: boolean // 必填，避免漏传导致切片状态被误改
}
