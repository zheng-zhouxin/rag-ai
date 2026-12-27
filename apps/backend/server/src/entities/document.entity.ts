import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

import { KnowledgeBaseEntity } from './knowledge-base.entity.js'

/**
 * 文档实体：知识库中的一个上传文件及其处理进度。
 * 记录原始文件位置、切片参数与处理状态，是切片的上游。
 */
@Entity({ name: 'documents' })
@Index('IDX_documents_knowledge_base_updated_at', ['knowledgeBaseId', 'updatedAt']) // 知识库内按更新时间倒序分页
export class DocumentEntity {
    @PrimaryGeneratedColumn()
    id!: number // 自增主键

    @Column({ name: 'knowledge_base_id', type: 'integer' })
    knowledgeBaseId!: number // 所属知识库 id

    @ManyToOne(() => KnowledgeBaseEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'knowledge_base_id' })
    knowledgeBase!: KnowledgeBaseEntity // 所属知识库；删除知识库时文档级联删除

    @Column({ name: 'name', type: 'varchar', length: 255 })
    name!: string // 原始文件名，列表展示与切片元数据都用它

    @Column({ name: 'storage_path', type: 'varchar', length: 500 })
    storagePath!: string // 文件在本地存储中的相对路径，重新解析时据此读回原文件

    @Column({ name: 'mime_type', type: 'varchar', length: 150 })
    mimeType!: string // 上传时声明的 MIME 类型，图片理解时用于拼 data URL

    @Column({ name: 'file_size', type: 'integer' })
    fileSize!: number // 文件字节数，用于列表展示与容量统计

    @Column({ type: 'varchar', length: 20, default: 'pending' })
    status!: 'pending' | 'processing' | 'chunked' | 'embedding' | 'completed' | 'failed' // 处理状态：待处理 → 切分中 → 已切片 → 向量化中 → 完成 / 失败
    @Column({ name: 'strategy', type: 'varchar', length: 30 })
    strategy!: 'intelligent' | 'length' | 'page' | 'heading' // 本次采用的切片策略

    @Column({ name: 'chunk_size', type: 'integer', default: 1000 })
    chunkSize!: number // 单切片目标长度，随文档落库便于复现与重切

    @Column({ name: 'chunk_overlap', type: 'integer', default: 100 })
    chunkOverlap!: number // 相邻切片的重叠长度，避免语义被切断

    @Column({ name: 'chunk_count', type: 'integer', default: 0 })
    chunkCount!: number // 已生成的切片数量，列表直接读取，避免每次 count 查询

    @Column({ name: 'import_type', type: 'varchar', length: 30, default: 'local-upload' })
    importType!: string // 导入方式，目前主要是本地上传

    @Column({ name: 'error_message', type: 'text', nullable: true })
    errorMessage!: string | null // 失败原因，成功时为 null，供前端提示与排查

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date // 创建时间

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date // 最后更新时间，状态流转时会刷新
}
