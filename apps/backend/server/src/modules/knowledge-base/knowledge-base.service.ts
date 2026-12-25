import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { KnowledgeBase } from '@zzx-rag-ai/contracts'
import { QueryFailedError, Repository } from 'typeorm'

import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import type { CreateKnowledgeBaseDto } from './dto/create-knowledge-base.dto.js'
import type { UpdateKnowledgeBaseDto } from './dto/update-knowledge-base.dto.js'

@Injectable()
export class KnowledgeBaseService {
    constructor(
        @InjectRepository(KnowledgeBaseEntity)
        private readonly knowledgeBaseRepository: Repository<KnowledgeBaseEntity>
    ) {}

    async list(ownerId: number): Promise<KnowledgeBase[]> {
        const knowledgeBases = await this.knowledgeBaseRepository.find({
            where: { ownerId },
            order: { updatedAt: 'DESC' },
        })

        return knowledgeBases.map(knowledgeBase => this.toKnowledgeBase(knowledgeBase))
    }

    async find(ownerId: number, id: number): Promise<KnowledgeBase> {
        return this.toKnowledgeBase(await this.findOwnedEntity(ownerId, id))
    }

    async create(ownerId: number, input: CreateKnowledgeBaseDto): Promise<KnowledgeBase> {
        const knowledgeBase = this.knowledgeBaseRepository.create({
            ownerId,
            name: input.name,
            description: input.description || null,
        })

        return this.toKnowledgeBase(await this.save(knowledgeBase))
    }

    async update(ownerId: number, id: number, input: UpdateKnowledgeBaseDto): Promise<KnowledgeBase> {
        const knowledgeBase = await this.findOwnedEntity(ownerId, id)

        if (input.name !== undefined) {
            knowledgeBase.name = input.name
        }
        if (input.description !== undefined) {
            knowledgeBase.description = input.description || null
        }

        return this.toKnowledgeBase(await this.save(knowledgeBase))
    }

    async delete(ownerId: number, id: number): Promise<{ id: number }> {
        const result = await this.knowledgeBaseRepository.delete({ id, ownerId })
        if (!result.affected) {
            throw new NotFoundException('知识库不存在')
        }

        return { id }
    }

    private async findOwnedEntity(ownerId: number, id: number): Promise<KnowledgeBaseEntity> {
        const knowledgeBase = await this.knowledgeBaseRepository.findOneBy({ id, ownerId })
        if (!knowledgeBase) {
            throw new NotFoundException('知识库不存在')
        }

        return knowledgeBase
    }

    private async save(knowledgeBase: KnowledgeBaseEntity): Promise<KnowledgeBaseEntity> {
        try {
            return await this.knowledgeBaseRepository.save(knowledgeBase)
        } catch (error) {
            if (error instanceof QueryFailedError && this.getDriverErrorCode(error) === '23505') {
                throw new ConflictException('知识库名称已存在')
            }
            throw error
        }
    }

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

    private getDriverErrorCode(error: QueryFailedError): string | undefined {
        const driverError = error.driverError as { code?: string }
        return driverError.code
    }
}
