import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

import { UserEntity } from './user.entity.js'

/**
 * 知识库实体：文档与切片的归属容器，按用户隔离。
 */
@Entity({ name: 'knowledge_bases' })
@Index('UQ_knowledge_bases_owner_name', ['ownerId', 'name'], { unique: true }) // 同一用户下知识库名称唯一
export class KnowledgeBaseEntity {
    @PrimaryGeneratedColumn()
    id!: number // 自增主键

    @Column({ name: 'owner_id', type: 'integer' })
    ownerId!: number // 所属用户 id，所有查询都带上它做数据隔离

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'owner_id' })
    owner!: UserEntity // 所属用户；注销用户时知识库级联删除

    @Column({ type: 'varchar', length: 100 })
    name!: string // 知识库名称，同一用户下不允许重名

    @Column({ type: 'text', nullable: true })
    description!: string | null // 简介，允许为空

    @Column({ name: 'document_count', type: 'integer', default: 0 })
    documentCount!: number // 文档数量，写操作时增量维护，避免列表页聚合查询

    @Column({ name: 'chunk_count', type: 'integer', default: 0 })
    chunkCount!: number // 切片总数，同样增量维护

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date // 创建时间

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date // 最后更新时间
}
