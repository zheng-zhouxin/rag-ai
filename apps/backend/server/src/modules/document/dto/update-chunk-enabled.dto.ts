import { IsBoolean } from 'class-validator'

export class UpdateChunkEnabledDto {
    @IsBoolean()
    enabled!: boolean
}
