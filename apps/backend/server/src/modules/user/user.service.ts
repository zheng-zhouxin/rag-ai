import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import type { AuthUser } from '@zzx-rag-ai/contracts'
import { hash } from 'bcryptjs'
import { QueryFailedError, Repository } from 'typeorm'

import { UserEntity } from '../../entities/user.entity.js'
import type { RegisterUserDto } from './dto/register-user.dto.js'

const PASSWORD_SALT_ROUNDS = 12

@Injectable()
export class UserService {
    constructor(
        @InjectRepository(UserEntity)
        private readonly userRepository: Repository<UserEntity>
    ) {}

    /**
     * 注册新用户：密码经 bcrypt 加盐哈希后入库，只返回脱敏后的用户信息
     * 用户名重复时抛 409，并发插入撞唯一约束时同样翻译成 409
     */
    async register(credentials: RegisterUserDto): Promise<AuthUser> {
        // 预检查重名，提前给出友好提示
        const existingUser = await this.userRepository.findOneBy({ username: credentials.username })
        if (existingUser) {
            throw new ConflictException('用户名已存在')
        }

        // create 只构造内存实体，save 才真正写入数据库；各字段由 ORM 回填
        const user = this.userRepository.create({
            username: credentials.username,
            passwordHash: await hash(credentials.password, PASSWORD_SALT_ROUNDS),
        })

        try {
            return this.toAuthUser(await this.userRepository.save(user))
        } catch (error) {
            // 并发注册时预检查不生效，由数据库唯一约束（PostgreSQL 23505）兜底
            if (error instanceof QueryFailedError && this.getDriverErrorCode(error) === '23505') {
                throw new ConflictException('用户名已存在')
            }
            throw error
        }
    }

    /**
     * 登录校验专用查询：passwordHash 在实体上标记了 select: false
     * 这里用 addSelect 显式取回哈希，供 bcrypt 比对
     */
    async findForAuthentication(username: string): Promise<UserEntity | null> {
        return this.userRepository
            .createQueryBuilder('user')
            .addSelect('user.passwordHash')
            .where('user.username = :username', { username })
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
     * 把实体裁剪成契约中的 AuthUser，是密码哈希等敏感字段的唯一出口防线
     */
    private toAuthUser(user: UserEntity): AuthUser {
        return { id: user.id, username: user.username }
    }

    /**
     * 读取驱动层错误码：TypeORM 未定义 driverError 的类型，其结构由 pg 驱动决定
     */
    private getDriverErrorCode(error: QueryFailedError): string | undefined {
        const driverError = error.driverError as { code?: string }
        return driverError.code
    }
}
