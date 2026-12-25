import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

import { UserEntity } from './user.entity.js'

@Entity({ name: 'knowledge_bases' })
@Index('UQ_knowledge_bases_owner_name', ['ownerId', 'name'], { unique: true })
export class KnowledgeBaseEntity {
    @PrimaryGeneratedColumn()
    id!: number

    @Column({ name: 'owner_id', type: 'integer' })
    ownerId!: number

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'owner_id' })
    owner!: UserEntity

    @Column({ type: 'varchar', length: 100 })
    name!: string

    @Column({ type: 'text', nullable: true })
    description!: string | null

    @Column({ name: 'document_count', type: 'integer', default: 0 })
    documentCount!: number

    @Column({ name: 'chunk_count', type: 'integer', default: 0 })
    chunkCount!: number

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date
}
