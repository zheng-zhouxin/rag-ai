import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'

@Entity({ name: 'users' })
export class UserEntity {
    // 自增主键，由数据库生成
    @PrimaryGeneratedColumn()
    id!: number

    // 登录名，唯一约束保证不重名，长度与注册 DTO 的 50 上限对齐
    @Column({ type: 'varchar', length: 50, unique: true })
    username!: string

    // bcrypt 哈希串（固定 60 字符），select: false 表示默认查询不返回，需显式 addSelect
    @Column({ name: 'password_hash', type: 'varchar', length: 60, select: false })
    passwordHash!: string

    // 创建时间，插入时由数据库自动写入
    @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date

    // 更新时间，每次更新记录时由数据库自动刷新
    @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date
}
