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

/** 通过 API Key 鉴权后得到的上下文：服务定义 + 该服务归属的用户 */
export type AuthenticatedServiceCall = {
    serviceCall: ServiceCall // 被调用的服务及其配置
    user: AuthUser // 服务归属用户，后续检索/问答都以他的身份执行
}

// 同一能力类型下最多可创建的服务数，避免被当成无限发放的公开接口
const MAX_SERVICE_CALLS_PER_CAPABILITY = 5

/** 服务调用服务：管理服务定义、签发 API Key，并提供对外调用的鉴权 */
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

    /** 列出当前用户的服务调用，可按能力类型过滤；一并带出密钥用于展示 */
    async list(ownerId: number, capability?: ServiceCapability): Promise<ServiceCall[]> {
        const serviceCalls = await this.serviceCallRepository.find({
            where: capability ? { ownerId, capability } : { ownerId },
            relations: { apiKeys: true }, // 列表页需要展示密钥数量与明细
            order: { updatedAt: 'DESC' },
        })

        return serviceCalls.map(serviceCall => this.toServiceCall(serviceCall))
    }

    /** 创建服务调用：限流校验 + 知识库归属校验后落库 */
    async create(ownerId: number, input: CreateServiceCallDto): Promise<ServiceCall> {
        const serviceCallCount = await this.serviceCallRepository.count({ where: { ownerId, capability: input.capability } })
        if (serviceCallCount >= MAX_SERVICE_CALLS_PER_CAPABILITY) {
            throw new BadRequestException('每类服务调用最多创建 5 个')
        }

        // 配置里引用的知识库必须都属于当前用户，防止借他人知识库对外提供接口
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

    /** 为服务签发新密钥：明文只在此刻生成，之后由数据库保存并随列表返回 */
    async createApiKey(ownerId: number, serviceCallId: string, input: CreateApiKeyDto) {
        const serviceCall = await this.findOwnedEntity(ownerId, serviceCallId)
        const apiKey = this.apiKeyRepository.create({
            serviceCallId: serviceCall.id,
            name: input.name.trim(),
            key: `mk_${randomBytes(24).toString('base64url')}`, // 24 字节随机量，前缀便于识别来源
            creator: serviceCall.owner?.username ?? 'unknown', // 历史数据可能缺 owner，兜底成 unknown
        })

        await this.apiKeyRepository.save(apiKey)
        return this.toApiKey(apiKey)
    }

    /** 对外调用鉴权：服务 id 与 key 必须同时匹配，且服务归属用户仍然存在 */
    async authenticate(serviceCallId: string, apiKey: string): Promise<AuthenticatedServiceCall> {
        const key = await this.apiKeyRepository.findOne({ where: { serviceCallId, key: apiKey } })
        if (!key) {
            throw new UnauthorizedException('API Key 无效')
        }

        const serviceCall = await this.serviceCallRepository.findOne({
            where: { id: serviceCallId },
            relations: { owner: true }, // 需要 owner 身份去执行检索，故一并加载
        })
        if (!serviceCall || !serviceCall.owner) {
            throw new UnauthorizedException('服务调用不存在')
        }

        return {
            serviceCall: this.toServiceCall(serviceCall),
            user: { id: serviceCall.owner.id, username: serviceCall.owner.username, email: serviceCall.owner.email },
        }
    }

    /** 校验服务能力与请求的接口是否匹配；不匹配按 404 处理，不暴露服务真实类型 */
    assertCapability(serviceCall: ServiceCall, expected: ServiceCapability): void {
        if (serviceCall.capability !== expected) {
            throw new NotFoundException('服务调用不存在')
        }
    }

    /** 按归属查询服务实体，写操作与鉴权前的统一前置校验 */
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

    /** 校验给定的知识库 id 是否全部属于该用户，数量不一致即视为不存在 */
    private async assertKnowledgeBasesOwned(ownerId: number, knowledgeBaseIds: number[]): Promise<void> {
        const knowledgeBases = await this.knowledgeBaseRepository.find({
            where: { id: In(knowledgeBaseIds), ownerId },
            select: { id: true },
        })
        if (knowledgeBases.length !== knowledgeBaseIds.length) {
            throw new NotFoundException('知识库不存在')
        }
    }

    /** 把请求 DTO 收敛成契约中的服务配置，剔除多余字段 */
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
            ...(config.rerankModel ? { rerankModel: config.rerankModel } : {}), // 未指定模型时不占字段
        }
    }

    /** 服务实体转契约对象：不暴露 ownerId 等内部关联字段 */
    private toServiceCall(serviceCall: ServiceCallEntity): ServiceCall {
        return {
            id: serviceCall.id,
            capability: serviceCall.capability,
            name: serviceCall.name,
            description: serviceCall.description,
            config: serviceCall.config,
            apiKeys: (serviceCall.apiKeys ?? []).map(apiKey => this.toApiKey(apiKey)), // 未加载关联时兜底为空数组
            createdAt: serviceCall.createdAt.toISOString(),
            updatedAt: serviceCall.updatedAt.toISOString(),
        }
    }

    /** 密钥实体转契约对象，时间统一转 ISO 字符串 */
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
