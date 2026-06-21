import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn,
  UpdateDateColumn, ManyToOne, OneToMany, JoinColumn, Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Workspace } from '../../workspaces/entities/workspace.entity';
import { Folder } from '../../workspaces/entities/folder.entity';
import { Collaborator } from './collaborator.entity';
import { BoardVersion } from './board-version.entity';
import { Comment } from '../../comments/entities/comment.entity';
import { Attachment } from '../../attachments/entities/attachment.entity';
import { AuditLog } from '../../audit/entities/audit-log.entity';

@Entity('boards')
export class Board {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'workspace_id' })
  workspaceId!: string;

  @ManyToOne(() => Workspace, (w) => w.boards, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspace_id' })
  workspace!: Workspace;

  @Column({ type: 'uuid', nullable: true, name: 'folder_id' })
  folderId!: string | null;

  @ManyToOne(() => Folder, (f) => f.boards, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'folder_id' })
  folder!: Folder | null;

  @Column({ type: 'varchar', length: 500 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true, name: 'thumbnail_url' })
  thumbnailUrl!: string | null;

  @Column({ type: 'jsonb', default: { version: '1.0', elements: [], layers: [], settings: {} } })
  content!: Record<string, unknown>;

  @Column({ type: 'jsonb', default: {} })
  settings!: Record<string, unknown>;

  @Column({ type: 'varchar', length: 30, default: 'private' })
  visibility!: string;

  @Column({ type: 'varchar', length: 255, nullable: true, name: 'password_hash' })
  passwordHash!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status!: string;

  @Column({ type: 'integer', default: 1 })
  version!: number;

  @Column({ type: 'timestamptz', nullable: true, name: 'last_edited_at' })
  lastEditedAt!: string | null;

  @Column({ type: 'uuid', nullable: true, name: 'last_edited_by' })
  lastEditedById!: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'last_edited_by' })
  lastEditedBy!: User | null;

  @Column({ type: 'text', array: true, default: {} })
  tags!: string[];

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @Column({ type: 'uuid', name: 'created_by' })
  createdById!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  createdBy!: User;

  @Column({ type: 'timestamptz', nullable: true, name: 'archived_at' })
  archivedAt!: string | null;

  @Column({ type: 'timestamptz', nullable: true, name: 'deleted_at' })
  deletedAt!: string | null;

  @OneToMany(() => Collaborator, (c) => c.board)
  collaborators!: Collaborator[];

  @OneToMany(() => BoardVersion, (v) => v.board)
  versions!: BoardVersion[];

  @OneToMany(() => Comment, (c) => c.board)
  comments!: Comment[];

  @OneToMany(() => Attachment, (a) => a.board)
  attachments!: Attachment[];

  @OneToMany(() => AuditLog, (a) => a.board)
  auditLogs!: AuditLog[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: string;
}
