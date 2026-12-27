import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

import { ServiceCallEntity } from './service-call.entity.js'

/**
 * API Key 实体：某个 AI 服务（service_calls）下的一把访问密钥。
 * 外部调用方凭 key 走公开接口，因此 key 必须全局唯一。
 */
@Entity({ name: 'api_keys' })
@Index('UQ_api_keys_key', ['key'], { unique: true }) // key 全局唯一，鉴权时按 key 反查所属服务
export class ApiKeyEntity {
    @PrimaryGeneratedColumn('uuid')
    id!: string // 主键，用 UUID 避免对外暴露时可被枚举出密钥总量

    @Column({ name: 'service_call_id', type: 'uuid' })
    serviceCallId!: string // 所属服务 id，显式列出便于不加载关联对象也能过滤

    @ManyToOne(() => ServiceCallEntity, serviceCall => serviceCall.apiKeys, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'service_call_id' })
    serviceCall!: ServiceCallEntity // 所属服务对象；多对一，删除服务时密钥级联删除

    @Column({ type: 'varchar', length: 100 })
    name!: string // 密钥名称，供用户区分用途（如「测试环境」「生产调用」）

    @Column({ type: 'varchar', length: 100 })
    key!: string // 密钥明文，接口鉴权时比对的实际值

    @Column({ type: 'varchar', length: 50 })
    creator!: string // 创建者用户名，仅用于列表展示与责任追溯

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date // 创建时间，由数据库自动写入

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date // 最后更新时间，由数据库自动维护
}
