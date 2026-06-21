import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, OneToMany, BeforeInsert, BeforeUpdate,
} from 'typeorm';
import { Workspace } from '../../workspaces/entities/workspace.entity';
import { Board } from '../../boards/entities/board.entity';
import { Collaborator } from '../../boards/entities/collaborator.entity';
import { Comment } from '../../comments/entities/comment.entity';
import { Attachment } from '../../attachments/entities/attachment.entity';
import { AuditLog } from '../../audit/entities/audit-log.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 255, nullable: true, name: 'password_hash' })
  passwordHash!: string | null;

  @Column({ type: 'varchar', length: 255 })
  name!: string;

  @Column({ type: 'varchar', length: 500, nullable: true, name: 'avatar_url' })
  avatarUrl!: string | null;

  @Column({ type: 'text', nullable: true })
  bio!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status!: string;

  @Column({ type: 'boolean', default: false, name: 'email_verified' })
  emailVerified!: boolean;

  @Column({ type: 'timestamptz', nullable: true, name: 'last_login_at' })
  lastLoginAt!: string | null;

  @Column({ type: 'jsonb', default: {} })
  preferences!: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: string;

  @OneToMany(() => Workspace, (w) => w.createdBy)
  ownedWorkspaces!: Workspace[];

  @OneToMany(() => Board, (b) => b.createdBy)
  createdBoards!: Board[];

  @OneToMany(() => Collaborator, (c) => c.user)
  collaborations!: Collaborator[];

  @OneToMany(() => Comment, (c) => c.createdBy)
  comments!: Comment[];

  @OneToMany(() => Attachment, (a) => a.createdBy)
  attachments!: Attachment[];

  @OneToMany(() => AuditLog, (a) => a.user)
  auditLogs!: AuditLog[];
}
