import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { QueryFailedError, Repository } from 'typeorm'

import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import type { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto.js'
import type { UpdateKnowledgeBaseDto } from './dto/update-knowledge-base.dto.js'

/** 知识库业务逻辑：所有操作都以 ownerId 为前置条件，天然做数据隔离 */
@Injectable()
export class KnowledgeBaseService {
    constructor(
        @InjectRepository(KnowledgeBaseEntity)
        private readonly knowledgeBaseRepository: Repository<KnowledgeBaseEntity>
    ) {}

    /** 列出当前用户的全部知识库，按最近更新倒序 */
    async list(ownerId: number): Promise<KnowledgeBase[]> {
        const knowledgeBases = await this.knowledgeBaseRepository.find({
            where: { ownerId }, // 只查自己的，越权访问不存在的 id 也能得到空结果
            order: { updatedAt: 'DESC' },
        })

        return knowledgeBases.map(knowledgeBase => this.toKnowledgeBase(knowledgeBase))
    }

    /** 查询单个知识库；不存在或不属于当前用户统一 404，不泄露存在性 */
    async find(ownerId: number, id: number): Promise<KnowledgeBase> {
        return this.toKnowledgeBase(await this.findOwnedEntity(ownerId, id))
    }

    /** 新建知识库，名称冲突时由唯一索引兜底并翻译成 409 */
    async create(ownerId: number, input: CreateKnowledgeBaseDto): Promise<KnowledgeBase> {
        const knowledgeBase = this.knowledgeBaseRepository.create({
            ownerId,
            name: input.name,
            description: input.description || null, // 空串统一存 null，避免展示时出现空白简介
        })

        return this.toKnowledgeBase(await this.save(knowledgeBase))
    }

    /** 局部更新：只有显式传入的字段才覆盖，未传的保持原值 */
    async update(ownerId: number, id: number, input: UpdateKnowledgeBaseDto): Promise<KnowledgeBase> {
        const knowledgeBase = await this.findOwnedEntity(ownerId, id)

        if (input.name !== undefined) {
            knowledgeBase.name = input.name
        }
        if (input.description !== undefined) {
            knowledgeBase.description = input.description || null // 传空串视为清空简介
        }

        return this.toKnowledgeBase(await this.save(knowledgeBase))
    }

    /** 删除知识库；条件里同时带 ownerId，杜绝误删他人数据 */
    async delete(ownerId: number, id: number): Promise<{ id: number }> {
        const result = await this.knowledgeBaseRepository.delete({ id, ownerId })
        if (!result.affected) {
            throw new NotFoundException('知识库不存在')
        }

        return { id }
    }

    /** 按归属查询实体，是各写操作的统一前置校验 */
    private async findOwnedEntity(ownerId: number, id: number): Promise<KnowledgeBaseEntity> {
        const knowledgeBase = await this.knowledgeBaseRepository.findOneBy({ id, ownerId })
        if (!knowledgeBase) {
            throw new NotFoundException('知识库不存在')
        }

        return knowledgeBase
    }

    /** 统一保存出口：把数据库唯一约束冲突翻译成业务可读的 409 */
    private async save(knowledgeBase: KnowledgeBaseEntity): Promise<KnowledgeBaseEntity> {
        try {
            return await this.knowledgeBaseRepository.save(knowledgeBase)
        } catch (error) {
            // PostgreSQL 23505 为唯一约束冲突，对应「同一用户下名称唯一」
            if (error instanceof QueryFailedError && this.getDriverErrorCode(error) === '23505') {
                throw new ConflictException('知识库名称已存在')
            }
            throw error
        }
    }

    /** 实体转契约对象：只暴露前端需要的字段，时间统一转 ISO 字符串 */
    private toKnowledgeBase(knowledgeBase: KnowledgeBaseEntity): KnowledgeBase {
        return {
            id: knowledgeBase.id,
            name: knowledgeBase.name,
            description: knowledgeBase.description,
            documentCount: knowledgeBase.documentCount,
            chunkCount: knowledgeBase.chunkCount,
            createdAt: knowledgeBase.createdAt.toISOString(),
            updatedAt: knowledgeBase.updatedAt.toISOString(),
        }
    }

    /** 读取驱动层错误码：TypeORM 未定义 driverError 类型，结构由 pg 驱动决定 */
    private getDriverErrorCode(error: QueryFailedError): string | undefined {
        const driverError = error.driverError as { code?: string }
        return driverError.code
    }
}
