import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

import { DocumentEntity } from './document.entity.js'
import { KnowledgeBaseEntity } from './knowledge-base.entity.js'

@Entity({ name: 'chunks' })
@Index('UQ_chunks_document_no', ['documentId', 'chunkNo'], { unique: true })
@Index('IDX_chunks_knowledge_base_chunk_no', ['knowledgeBaseId', 'chunkNo'])
export class ChunkEntity {
    @PrimaryGeneratedColumn()
    id!: number

    @Column({ name: 'knowledge_base_id', type: 'integer' })
    knowledgeBaseId!: number

    @ManyToOne(() => KnowledgeBaseEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'knowledge_base_id' })
    knowledgeBase!: KnowledgeBaseEntity

    @Column({ name: 'document_id', type: 'integer' })
    documentId!: number

    @ManyToOne(() => DocumentEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'document_id' })
    document!: DocumentEntity

    @Column({ name: 'chunk_no', type: 'integer' })
    chunkNo!: number

    @Column({ name: 'source_name', type: 'varchar', length: 255 })
    sourceName!: string

    @Column({ type: 'text' })
    content!: string

    @Column({ name: 'char_count', type: 'integer' })
    charCount!: number

    @Column({ type: 'vector', nullable: true })
    embedding!: number[] | null

    @Column({ type: 'jsonb', default: {} })
    metadata!: Record<string, unknown>

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date
}
