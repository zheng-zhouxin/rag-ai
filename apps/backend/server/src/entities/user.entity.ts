import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

/**
 * 用户实体：只存账号与密码哈希，具体业务数据通过各表的 owner_id 归属到用户。
 */
@Entity({ name: 'users' })
export class UserEntity {
    @PrimaryGeneratedColumn()
    id!: number // 自增主键，作为其他表 owner_id 的引用目标

    @Column({ type: 'varchar', length: 50, unique: true })
    username!: string // 登录名，全局唯一，注册时由业务层与数据库双重保证

    @Column({ name: 'password_hash', type: 'varchar', length: 60, select: false })
    passwordHash!: string // bcrypt 哈希；select: false 使普通查询不会带出，避免误泄露

    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date // 注册时间，由数据库自动写入

    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date // 最后更新时间，由数据库自动维护
}
