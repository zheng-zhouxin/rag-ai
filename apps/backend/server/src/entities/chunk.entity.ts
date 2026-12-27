import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

import { DocumentEntity } from './document.entity.js'
import { KnowledgeBaseEntity } from './knowledge-base.entity.js'

/**
 * 文档切片实体：知识库检索的最小单位。
 * 一个文档会被切成多条切片，content 存原文，embedding 存对应向量。
 */
@Entity({ name: 'chunks' })
@Index('UQ_chunks_document_no', ['documentId', 'chunkNo'], { unique: true }) // 同一文档内切片序号唯一，防止重复生成
@Index('IDX_chunks_knowledge_base_chunk_no', ['knowledgeBaseId', 'chunkNo']) // 按知识库维度按序取切片
export class ChunkEntity {
    @PrimaryGeneratedColumn()
    id!: number // 自增主键

    @Column({ name: 'knowledge_base_id', type: 'integer' })
    knowledgeBaseId!: number // 所属知识库 id，冗余一份让检索过滤时无需多表关联

    @ManyToOne(() => KnowledgeBaseEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'knowledge_base_id' })
    knowledgeBase!: KnowledgeBaseEntity // 所属知识库；删除知识库时切片级联删除

    @Column({ name: 'document_id', type: 'integer' })
    documentId!: number // 来源文档 id

    @ManyToOne(() => DocumentEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'document_id' })
    document!: DocumentEntity // 来源文档；删除文档时切片级联删除

    @Column({ name: 'chunk_no', type: 'integer' })
    chunkNo!: number // 文档内的切片序号，从 0 开始，用于还原原文顺序

    @Column({ name: 'source_name', type: 'varchar', length: 255 })
    sourceName!: string // 原始文件名，检索命中时直接展示给用户

    @Column({ type: 'text' })
    content!: string // 切片正文，同时也是返回给用户的引用内容

    @Column({ name: 'char_count', type: 'integer' })
    charCount!: number // 正文字符数，便于统计与超长内容裁剪

    @Column({ type: 'vector', nullable: true })
    embedding!: number[] | null // 向量表示；为空说明该切片尚未完成向量化

    @Column({ type: 'jsonb', default: {} })
    metadata!: Record<string, unknown> // 页码、行号、切片策略等结构化元数据

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date // 创建时间

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date // 最后更新时间（如重新向量化时会刷新）
}
