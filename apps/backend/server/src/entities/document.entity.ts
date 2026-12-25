import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

import { KnowledgeBaseEntity } from './knowledge-base.entity.js'

@Entity({ name: 'documents' })
@Index('IDX_documents_knowledge_base_updated_at', ['knowledgeBaseId', 'updatedAt'])
export class DocumentEntity {
    @PrimaryGeneratedColumn()
    id!: number

    @Column({ name: 'knowledge_base_id', type: 'integer' })
    knowledgeBaseId!: number

    @ManyToOne(() => KnowledgeBaseEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'knowledge_base_id' })
    knowledgeBase!: KnowledgeBaseEntity

    @Column({ name: 'name', type: 'varchar', length: 255 })
    name!: string

    @Column({ name: 'storage_path', type: 'varchar', length: 500 })
    storagePath!: string

    @Column({ name: 'mime_type', type: 'varchar', length: 150 })
    mimeType!: string

    @Column({ name: 'file_size', type: 'integer' })
    fileSize!: number

    @Column({ type: 'varchar', length: 20, default: 'pending' })
    status!: 'pending' | 'processing' | 'chunked' | 'embedding' | 'completed' | 'failed'
    @Column({ name: 'strategy', type: 'varchar', length: 30 })
    strategy!: 'intelligent' | 'length' | 'page' | 'heading'

    @Column({ name: 'chunk_size', type: 'integer', default: 1000 })
    chunkSize!: number

    @Column({ name: 'chunk_overlap', type: 'integer', default: 100 })
    chunkOverlap!: number

    @Column({ name: 'chunk_count', type: 'integer', default: 0 })
    chunkCount!: number

    @Column({ name: 'import_type', type: 'varchar', length: 30, default: 'local-upload' })
    importType!: string

    @Column({ name: 'error_message', type: 'text', nullable: true })
    errorMessage!: string | null

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date
}
