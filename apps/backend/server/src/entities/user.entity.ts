import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

/**
 * 用户实体：存登录邮箱、用户名与密码哈希，具体业务数据通过各表的 owner_id 归属到用户。
 */
@Entity({ name: 'users' })
export class UserEntity {
    @PrimaryGeneratedColumn()
    id!: number // 自增主键，作为其他表 owner_id 的引用目标

    @Column({ type: 'varchar', length: 255, unique: true })
    email!: string // 登录邮箱，全局唯一；注册时需通过邮件验证后才能登录

    @Column({ type: 'varchar', length: 50, unique: true })
    username!: string // 展示用用户名，全局唯一，注册时由业务层与数据库双重保证

    @Column({ name: 'password_hash', type: 'varchar', length: 60, select: false })
    passwordHash!: string // bcrypt 哈希；select: false 使普通查询不会带出，避免误泄露

    @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
    emailVerifiedAt!: Date | null // 邮箱验证通过时间，为 null 表示尚未验证，登录时据此拦截

    @Column({ name: 'verify_token', type: 'varchar', length: 64, unique: true, nullable: true })
    verifyToken!: string | null // 邮箱验证令牌，验证成功后清空，避免链接被重复使用

    @Column({ name: 'verify_token_expires_at', type: 'timestamptz', nullable: true })
    verifyTokenExpiresAt!: Date | null // 验证令牌过期时间，与邮件中承诺的 24 小时有效期一致

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date // 注册时间，由数据库自动写入

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date // 最后更新时间，由数据库自动维护
}
