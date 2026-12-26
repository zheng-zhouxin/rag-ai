import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

import { ServiceCallEntity } from './service-call.entity.js'

@Entity({ name: 'api_keys' })
@Index('UQ_api_keys_key', ['key'], { unique: true })
export class ApiKeyEntity {
    @PrimaryGeneratedColumn('uuid')
    id!: string

    @Column({ name: 'service_call_id', type: 'uuid' })
    serviceCallId!: string

    @ManyToOne(() => ServiceCallEntity, serviceCall => serviceCall.apiKeys, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'service_call_id' })
    serviceCall!: ServiceCallEntity

    @Column({ type: 'varchar', length: 100 })
    name!: string

    @Column({ type: 'varchar', length: 100 })
    key!: string

    @Column({ type: 'varchar', length: 50 })
    creator!: string

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date
}
