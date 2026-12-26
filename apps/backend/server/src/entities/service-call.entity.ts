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

@Entity({ name: 'service_calls' })
@Index('IDX_service_calls_owner_capability', ['ownerId', 'capability'])
export class ServiceCallEntity {
    @PrimaryGeneratedColumn('uuid')
    id!: string

    @Column({ name: 'owner_id', type: 'integer' })
    ownerId!: number

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'owner_id' })
    owner!: UserEntity

    @Column({ type: 'varchar', length: 32 })
    capability!: ServiceCapability

    @Column({ type: 'varchar', length: 100 })
    name!: string

    @Column({ type: 'text', nullable: true })
    description!: string | null

    @Column({ type: 'jsonb' })
    config!: ServiceCallConfig

    @OneToMany(() => ApiKeyEntity, apiKey => apiKey.serviceCall, { cascade: true })
    apiKeys!: ApiKeyEntity[]

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date
}
