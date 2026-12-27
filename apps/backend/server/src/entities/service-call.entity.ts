import type { ServiceCallConfig, ServiceCapability } from '@zzx-rag-ai/contracts'
import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm'

import { ApiKeyEntity } from './api-key.entity.js'
import { UserEntity } from './user.entity.js'

/**
 * 服务调用实体：用户把知识库能力包装成一个可对外调用的服务。
 * 一条记录包含能力类型、参数配置以及若干把 API Key。
 */
@Entity({ name: 'service_calls' })
@Index('IDX_service_calls_owner_capability', ['ownerId', 'capability']) // 按用户 + 能力类型列表查询
export class ServiceCallEntity {
    @PrimaryGeneratedColumn('uuid')
    id!: string // 主键，UUID 对外可见且不可枚举

    @Column({ name: 'owner_id', type: 'integer' })
    ownerId!: number // 所属用户 id，所有操作都据此校验归属

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'owner_id' })
    owner!: UserEntity // 所属用户；注销用户时服务级联删除

    @Column({ type: 'varchar', length: 32 })
    capability!: ServiceCapability // 能力类型，决定调用时走检索还是问答链路

    @Column({ type: 'varchar', length: 100 })
    name!: string // 服务名称，供用户识别

    @Column({ type: 'text', nullable: true })
    description!: string | null // 服务说明，允许为空

    @Column({ type: 'jsonb' })
    config!: ServiceCallConfig // 服务配置（如默认知识库、召回数量、模型参数）

    @OneToMany(() => ApiKeyEntity, apiKey => apiKey.serviceCall, { cascade: true })
    apiKeys!: ApiKeyEntity[] // 该服务下的密钥列表；级联保存，一次提交即可同步增删

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date // 创建时间

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date // 最后更新时间
}
