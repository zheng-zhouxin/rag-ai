import { IsIn, IsOptional } from 'class-validator'

/** 服务调用列表的查询参数：按能力类型筛选 */
export class ServiceCallListQueryDto {
    @IsOptional()
    @IsIn(['retrieval', 'knowledge_qa'])
    capability?: 'retrieval' | 'knowledge_qa' // 不传则返回全部类型
}
