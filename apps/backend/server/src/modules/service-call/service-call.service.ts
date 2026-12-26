import { randomBytes } from 'node:crypto'

import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { AuthUser, ServiceCall, ServiceCallConfig, ServiceCapability } from '@zzx-rag-ai/contracts'
import { In, Repository } from 'typeorm'

import { ApiKeyEntity } from '../../entities/api-key.entity.js'
import { KnowledgeBaseEntity } from '../../entities/knowledge-base.entity.js'
import { ServiceCallEntity } from '../../entities/service-call.entity.js'
import type { CreateApiKeyDto } from './dto/create-api-key.dto.js'
import type { CreateServiceCallDto } from './dto/create-service-call.dto.js'

export type AuthenticatedServiceCall = {
    serviceCall: ServiceCall
    user: AuthUser
}

const MAX_SERVICE_CALLS_PER_CAPABILITY = 5

@Injectable()
export class ServiceCallService {
    constructor(
        @InjectRepository(ServiceCallEntity)
        private readonly serviceCallRepository: Repository<ServiceCallEntity>,
        @InjectRepository(ApiKeyEntity)
        private readonly apiKeyRepository: Repository<ApiKeyEntity>,
        @InjectRepository(KnowledgeBaseEntity)
        private readonly knowledgeBaseRepository: Repository<KnowledgeBaseEntity>
    ) {}

    async list(ownerId: number, capability?: ServiceCapability): Promise<ServiceCall[]> {
        const serviceCalls = await this.serviceCallRepository.find({
            where: capability ? { ownerId, capability } : { ownerId },
            relations: { apiKeys: true },
            order: { updatedAt: 'DESC' },
        })

        return serviceCalls.map(serviceCall => this.toServiceCall(serviceCall))
    }

    async create(ownerId: number, input: CreateServiceCallDto): Promise<ServiceCall> {
        const serviceCallCount = await this.serviceCallRepository.count({ where: { ownerId, capability: input.capability } })
        if (serviceCallCount >= MAX_SERVICE_CALLS_PER_CAPABILITY) {
            throw new BadRequestException('每类服务调用最多创建 5 个')
        }

        await this.assertKnowledgeBasesOwned(
            ownerId,
            input.config.knowledgeBases.map(item => item.knowledgeBaseId)
        )

        const serviceCall = this.serviceCallRepository.create({
            ownerId,
            capability: input.capability,
            name: input.name.trim(),
            description: input.description?.trim() || null,
            config: this.toConfig(input.config),
            apiKeys: [],
        })

        return this.toServiceCall(await this.serviceCallRepository.save(serviceCall))
    }

    async createApiKey(ownerId: number, serviceCallId: string, input: CreateApiKeyDto) {
        const serviceCall = await this.findOwnedEntity(ownerId, serviceCallId)
        const apiKey = this.apiKeyRepository.create({
            serviceCallId: serviceCall.id,
            name: input.name.trim(),
            key: `mk_${randomBytes(24).toString('base64url')}`,
            creator: serviceCall.owner?.username ?? 'unknown',
        })

        await this.apiKeyRepository.save(apiKey)
        return this.toApiKey(apiKey)
    }

    async authenticate(serviceCallId: string, apiKey: string): Promise<AuthenticatedServiceCall> {
        const key = await this.apiKeyRepository.findOne({ where: { serviceCallId, key: apiKey } })
        if (!key) {
            throw new UnauthorizedException('API Key 无效')
        }

        const serviceCall = await this.serviceCallRepository.findOne({
            where: { id: serviceCallId },
            relations: { owner: true },
        })
        if (!serviceCall || !serviceCall.owner) {
            throw new UnauthorizedException('服务调用不存在')
        }

        return {
            serviceCall: this.toServiceCall(serviceCall),
            user: { id: serviceCall.owner.id, username: serviceCall.owner.username },
        }
    }

    assertCapability(serviceCall: ServiceCall, expected: ServiceCapability): void {
        if (serviceCall.capability !== expected) {
            throw new NotFoundException('服务调用不存在')
        }
    }

    private async findOwnedEntity(ownerId: number, serviceCallId: string): Promise<ServiceCallEntity> {
        const serviceCall = await this.serviceCallRepository.findOne({
            where: { id: serviceCallId, ownerId },
            relations: { owner: true },
        })
        if (!serviceCall) {
            throw new NotFoundException('服务调用不存在')
        }

        return serviceCall
    }

    private async assertKnowledgeBasesOwned(ownerId: number, knowledgeBaseIds: number[]): Promise<void> {
        const knowledgeBases = await this.knowledgeBaseRepository.find({
            where: { id: In(knowledgeBaseIds), ownerId },
            select: { id: true },
        })
        if (knowledgeBases.length !== knowledgeBaseIds.length) {
            throw new NotFoundException('知识库不存在')
        }
    }

    private toConfig(config: CreateServiceCallDto['config']): ServiceCallConfig {
        return {
            knowledgeBases: config.knowledgeBases.map(item => ({
                knowledgeBaseId: item.knowledgeBaseId,
                weight: item.weight,
            })),
            topK: config.topK,
            minScore: config.minScore,
            denseWeight: config.denseWeight,
            rerank: config.rerank,
            ...(config.rerankModel ? { rerankModel: config.rerankModel } : {}),
        }
    }

    private toServiceCall(serviceCall: ServiceCallEntity): ServiceCall {
        return {
            id: serviceCall.id,
            capability: serviceCall.capability,
            name: serviceCall.name,
            description: serviceCall.description,
            config: serviceCall.config,
            apiKeys: (serviceCall.apiKeys ?? []).map(apiKey => this.toApiKey(apiKey)),
            createdAt: serviceCall.createdAt.toISOString(),
            updatedAt: serviceCall.updatedAt.toISOString(),
        }
    }

    private toApiKey(apiKey: ApiKeyEntity) {
        return {
            id: apiKey.id,
            serviceCallId: apiKey.serviceCallId,
            name: apiKey.name,
            key: apiKey.key,
            creator: apiKey.creator,
            createdAt: apiKey.createdAt.toISOString(),
            updatedAt: apiKey.updatedAt.toISOString(),
        }
    }
}
