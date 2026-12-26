import { IsNotEmpty, IsString, MaxLength } from 'class-validator'

export class ServiceRetrievalRequestDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(1500)
    query!: string
}
