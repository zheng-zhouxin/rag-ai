import { randomUUID } from 'node:crypto'

import { BadRequestException, ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { AuthUser } from '@zzx-rag-ai/contracts'
import { hash } from 'bcryptjs'
import { QueryFailedError, Repository } from 'typeorm'

import { UserEntity } from '../../entities/user.entity.js'
import { EmailService } from '../email/email.service.js'
import type { RegisterUserDto } from './dto/register-user.dto.js'

const PASSWORD_SALT_ROUNDS = 12

/** 验证令牌有效期：与验证邮件正文中承诺的 24 小时保持一致 */
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000

@Injectable()
export class UserService {
    constructor(
        @InjectRepository(UserEntity)
        private readonly userRepository: Repository<UserEntity>,
        @Inject(EmailService)
        private readonly emailService: EmailService
    ) {}

    /**
     * 注册新用户：密码经 bcrypt 加盐哈希后入库，再发送邮箱验证邮件。
     * 邮件未发出时直接抛错、不落库，避免留下永远无法验证的账号。
     */
    async register(credentials: RegisterUserDto): Promise<AuthUser> {
        // 预检查重，提前给出友好提示；并发插入仍由数据库唯一约束兜底
        const existingEmail = await this.userRepository.findOneBy({ email: credentials.email })
        if (existingEmail) {
            throw new ConflictException('该邮箱已被注册')
        }

        const existingUsername = await this.userRepository.findOneBy({ username: credentials.username })
        if (existingUsername) {
            throw new ConflictException('用户名已存在')
        }

        // 验证令牌一次性使用，24 小时后失效；先发信再落库，发信失败时数据库不会留下脏数据
        const verifyToken = randomUUID()
        await this.emailService.sendVerifyEmail(credentials.email, verifyToken)

        // create 只构造内存实体，save 才真正写入数据库；各字段由 ORM 回填
        const user = this.userRepository.create({
            email: credentials.email,
            username: credentials.username,
            passwordHash: await hash(credentials.password, PASSWORD_SALT_ROUNDS),
            emailVerifiedAt: null,
            verifyToken,
            verifyTokenExpiresAt: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
        })

        try {
            return this.toAuthUser(await this.userRepository.save(user))
        } catch (error) {
            // 并发注册时预检查不生效，由数据库唯一约束（PostgreSQL 23505）兜底
            if (error instanceof QueryFailedError && this.getDriverErrorCode(error) === '23505') {
                throw new ConflictException('邮箱或用户名已被占用')
            }
            throw error
        }
    }

    /**
     * 校验邮箱验证令牌并标记邮箱已验证，令牌使用后立即清空，链接不可重复点击。
     * @param token 邮件链接中携带的验证令牌
     * @returns 验证成功后的提示文案
     */
    async verifyEmail(token: string): Promise<{ message: string }> {
        const user = await this.userRepository.findOneBy({ verifyToken: token })
        if (!user) {
            throw new BadRequestException('验证链接无效或已被使用')
        }

        if (user.emailVerifiedAt) {
            throw new BadRequestException('邮箱已完成验证，请直接登录')
        }

        // 过期链接不再放行，提示用户重新注册以获取新链接
        if (!user.verifyTokenExpiresAt || user.verifyTokenExpiresAt.getTime() < Date.now()) {
            throw new BadRequestException('验证链接已过期，请重新注册获取新的验证邮件')
        }

        user.emailVerifiedAt = new Date()
        user.verifyToken = null
        user.verifyTokenExpiresAt = null
        await this.userRepository.save(user)

        return { message: '邮箱验证成功，请登录' }
    }

    /**
     * 登录校验专用查询：账号可传邮箱或用户名，两列都参与匹配
     * passwordHash 在实体上标记了 select: false，这里用 addSelect 显式取回哈希，供 bcrypt 比对
     */
    async findForAuthentication(account: string): Promise<UserEntity | null> {
        return this.userRepository
            .createQueryBuilder('user')
            .addSelect('user.passwordHash')
            .where('user.email = :account OR user.username = :account', { account })
            .getOne()
    }

    /**
     * 按 id 查询公开信息，供 JwtStrategy 校验 token 后确认用户仍然存在
     * 查不到说明用户已被删除，抛 401 让前端重新登录
     */
    async findPublicById(id: number): Promise<AuthUser> {
        const user = await this.userRepository.findOneBy({ id })
        if (!user) {
            throw new UnauthorizedException('登录状态已失效')
        }
        return this.toAuthUser(user)
    }

    /**
     * 把实体裁剪成契约中的 AuthUser，是密码哈希、验证令牌等敏感字段的唯一出口防线
     */
    private toAuthUser(user: UserEntity): AuthUser {
        return { id: user.id, username: user.username, email: user.email }
    }

    /**
     * 读取驱动层错误码：TypeORM 未定义 driverError 的类型，其结构由 pg 驱动决定
     */
    private getDriverErrorCode(error: QueryFailedError): string | undefined {
        const driverError = error.driverError as { code?: string }
        return driverError.code
    }
}
