// ============================================================
// DrawFlow Migration 001 – Initial Schema
// Complete PostgreSQL schema with JSONB, indexes, constraints
// ============================================================

import { MigrationInterface, QueryRunner, Table, TableIndex, TableForeignKey } from 'typeorm';

export class InitialSchema001 implements MigrationInterface {
  name = 'InitialSchema001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Enable required extensions
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    // ========================================
    // USERS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'users',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'email', type: 'varchar', length: '255', isUnique: true, isNullable: false },
          { name: 'password_hash', type: 'varchar', length: '255', isNullable: true },
          { name: 'name', type: 'varchar', length: '255', isNullable: false },
          { name: 'avatar_url', type: 'varchar', length: '500', isNullable: true },
          { name: 'bio', type: 'text', isNullable: true },
          { name: 'status', type: 'varchar', length: '20', default: "'pending'" },
          { name: 'email_verified', type: 'boolean', default: false },
          { name: 'last_login_at', type: 'timestamptz', isNullable: true },
          { name: 'preferences', type: 'jsonb', default: "'{}'" },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createIndices('users', [
      new TableIndex({ name: 'idx_users_email', columnNames: ['email'] }),
      new TableIndex({ name: 'idx_users_status', columnNames: ['status'] }),
      new TableIndex({ name: 'idx_users_created_at', columnNames: ['created_at'] }),
    ]);

    // ========================================
    // AUTH ACCOUNTS (OAuth)
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'auth_accounts',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'user_id', type: 'uuid', isNullable: false },
          { name: 'provider', type: 'varchar', length: '50', isNullable: false },
          { name: 'provider_account_id', type: 'varchar', length: '255', isNullable: false },
          { name: 'access_token', type: 'text', isNullable: true },
          { name: 'refresh_token', type: 'text', isNullable: true },
          { name: 'expires_at', type: 'bigint', isNullable: true },
          { name: 'token_type', type: 'varchar', length: '50', isNullable: true },
          { name: 'scope', type: 'varchar', length: '255', isNullable: true },
          { name: 'id_token', type: 'text', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'auth_accounts',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createIndex('auth_accounts', new TableIndex({
      name: 'idx_auth_accounts_provider',
      columnNames: ['provider', 'provider_account_id'],
      isUnique: true,
    }));

    // ========================================
    // SESSIONS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'sessions',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'user_id', type: 'uuid', isNullable: false },
          { name: 'token', type: 'varchar', length: '500', isNullable: false, isUnique: true },
          { name: 'refresh_token', type: 'varchar', length: '500', isNullable: true },
          { name: 'ip_address', type: 'varchar', length: '45', isNullable: true },
          { name: 'user_agent', type: 'text', isNullable: true },
          { name: 'expires_at', type: 'timestamptz', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'sessions',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createIndices('sessions', [
      new TableIndex({ name: 'idx_sessions_token', columnNames: ['token'] }),
      new TableIndex({ name: 'idx_sessions_user_id', columnNames: ['user_id'] }),
      new TableIndex({ name: 'idx_sessions_expires_at', columnNames: ['expires_at'] }),
    ]);

    // ========================================
    // WORKSPACES
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'workspaces',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'name', type: 'varchar', length: '255', isNullable: false },
          { name: 'slug', type: 'varchar', length: '255', isNullable: false, isUnique: true },
          { name: 'description', type: 'text', isNullable: true },
          { name: 'logo_url', type: 'varchar', length: '500', isNullable: true },
          { name: 'plan', type: 'varchar', length: '20', default: "'free'" },
          { name: 'settings', type: 'jsonb', default: "'{}'" },
          { name: 'storage_used', type: 'bigint', default: 0 },
          { name: 'storage_limit', type: 'bigint', default: '1073741824' }, // 1GB free
          { name: 'created_by', type: 'uuid', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'workspaces',
      new TableForeignKey({
        columnNames: ['created_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    );

    await queryRunner.createIndices('workspaces', [
      new TableIndex({ name: 'idx_workspaces_slug', columnNames: ['slug'] }),
      new TableIndex({ name: 'idx_workspaces_created_by', columnNames: ['created_by'] }),
    ]);

    // ========================================
    // WORKSPACE MEMBERS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'workspace_members',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'workspace_id', type: 'uuid', isNullable: false },
          { name: 'user_id', type: 'uuid', isNullable: false },
          { name: 'role', type: 'varchar', length: '20', default: "'member'" },
          { name: 'invited_by', type: 'uuid', isNullable: true },
          { name: 'joined_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('workspace_members', [
      new TableForeignKey({
        columnNames: ['workspace_id'],
        referencedTableName: 'workspaces',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['invited_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    ]);

    await queryRunner.createIndex('workspace_members', new TableIndex({
      name: 'idx_workspace_members_unique',
      columnNames: ['workspace_id', 'user_id'],
      isUnique: true,
    }));

    // ========================================
    // FOLDERS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'folders',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'workspace_id', type: 'uuid', isNullable: false },
          { name: 'parent_id', type: 'uuid', isNullable: true },
          { name: 'name', type: 'varchar', length: '255', isNullable: false },
          { name: 'color', type: 'varchar', length: '7', isNullable: true },
          { name: 'icon', type: 'varchar', length: '50', isNullable: true },
          { name: 'sort_order', type: 'integer', default: 0 },
          { name: 'created_by', type: 'uuid', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('folders', [
      new TableForeignKey({
        columnNames: ['workspace_id'],
        referencedTableName: 'workspaces',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['parent_id'],
        referencedTableName: 'folders',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['created_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    ]);

    await queryRunner.createIndices('folders', [
      new TableIndex({ name: 'idx_folders_workspace', columnNames: ['workspace_id'] }),
      new TableIndex({ name: 'idx_folders_parent', columnNames: ['parent_id'] }),
    ]);

    // ========================================
    // BOARDS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'boards',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'workspace_id', type: 'uuid', isNullable: false },
          { name: 'folder_id', type: 'uuid', isNullable: true },
          { name: 'title', type: 'varchar', length: '500', isNullable: false },
          { name: 'description', type: 'text', isNullable: true },
          { name: 'thumbnail_url', type: 'varchar', length: '500', isNullable: true },
          { name: 'content', type: 'jsonb', default: "'{\"version\":\"1.0\",\"elements\":[],\"layers\":[],\"settings\":{}}'" },
          { name: 'settings', type: 'jsonb', default: "'{}'" },
          { name: 'visibility', type: 'varchar', length: '30', default: "'private'" },
          { name: 'password_hash', type: 'varchar', length: '255', isNullable: true },
          { name: 'status', type: 'varchar', length: '20', default: "'active'" },
          { name: 'version', type: 'integer', default: 1 },
          { name: 'last_edited_at', type: 'timestamptz', isNullable: true },
          { name: 'last_edited_by', type: 'uuid', isNullable: true },
          { name: 'tags', type: 'text', isArray: true, default: '{}' },
          { name: 'metadata', type: 'jsonb', default: "'{}'" },
          { name: 'created_by', type: 'uuid', isNullable: false },
          { name: 'archived_at', type: 'timestamptz', isNullable: true },
          { name: 'deleted_at', type: 'timestamptz', isNullable: true },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('boards', [
      new TableForeignKey({
        columnNames: ['workspace_id'],
        referencedTableName: 'workspaces',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['folder_id'],
        referencedTableName: 'folders',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
      new TableForeignKey({
        columnNames: ['created_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
      new TableForeignKey({
        columnNames: ['last_edited_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    ]);

    await queryRunner.createIndices('boards', [
      new TableIndex({ name: 'idx_boards_workspace', columnNames: ['workspace_id'] }),
      new TableIndex({ name: 'idx_boards_folder', columnNames: ['folder_id'] }),
      new TableIndex({ name: 'idx_boards_status', columnNames: ['status'] }),
      new TableIndex({ name: 'idx_boards_visibility', columnNames: ['visibility'] }),
      new TableIndex({ name: 'idx_boards_created_by', columnNames: ['created_by'] }),
      new TableIndex({ name: 'idx_boards_last_edited', columnNames: ['last_edited_at'] }),
      new TableIndex({ name: 'idx_boards_tags', columnNames: ['tags'], using: 'gin' }),
      new TableIndex({ name: 'idx_boards_content', columnNames: ['content'], using: 'gin' }),
    ]);

    // ========================================
    // BOARD VERSIONS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'board_versions',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'board_id', type: 'uuid', isNullable: false },
          { name: 'version', type: 'integer', isNullable: false },
          { name: 'snapshot', type: 'jsonb', isNullable: false },
          { name: 'summary', type: 'varchar', length: '500', isNullable: true },
          { name: 'created_by', type: 'uuid', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('board_versions', [
      new TableForeignKey({
        columnNames: ['board_id'],
        referencedTableName: 'boards',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['created_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    ]);

    await queryRunner.createIndex('board_versions', new TableIndex({
      name: 'idx_board_versions_unique',
      columnNames: ['board_id', 'version'],
      isUnique: true,
    }));

    // ========================================
    // COLLABORATORS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'collaborators',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'board_id', type: 'uuid', isNullable: false },
          { name: 'user_id', type: 'uuid', isNullable: false },
          { name: 'role', type: 'varchar', length: '20', default: "'viewer'" },
          { name: 'added_by', type: 'uuid', isNullable: true },
          { name: 'added_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('collaborators', [
      new TableForeignKey({
        columnNames: ['board_id'],
        referencedTableName: 'boards',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['added_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    ]);

    await queryRunner.createIndex('collaborators', new TableIndex({
      name: 'idx_collaborators_unique',
      columnNames: ['board_id', 'user_id'],
      isUnique: true,
    }));

    // ========================================
    // BOARD INVITES
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'board_invites',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'board_id', type: 'uuid', isNullable: false },
          { name: 'email', type: 'varchar', length: '255', isNullable: false },
          { name: 'role', type: 'varchar', length: '20', default: "'viewer'" },
          { name: 'token', type: 'varchar', length: '500', isNullable: false, isUnique: true },
          { name: 'status', type: 'varchar', length: '20', default: "'pending'" },
          { name: 'message', type: 'text', isNullable: true },
          { name: 'expires_at', type: 'timestamptz', isNullable: false },
          { name: 'created_by', type: 'uuid', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('board_invites', [
      new TableForeignKey({
        columnNames: ['board_id'],
        referencedTableName: 'boards',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['created_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    ]);

    await queryRunner.createIndices('board_invites', [
      new TableIndex({ name: 'idx_board_invites_token', columnNames: ['token'] }),
      new TableIndex({ name: 'idx_board_invites_email', columnNames: ['email'] }),
    ]);

    // ========================================
    // COMMENTS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'comments',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'board_id', type: 'uuid', isNullable: false },
          { name: 'parent_id', type: 'uuid', isNullable: true },
          { name: 'element_id', type: 'varchar', length: '100', isNullable: true },
          { name: 'content', type: 'text', isNullable: false },
          { name: 'position', type: 'jsonb', isNullable: true },
          { name: 'is_resolved', type: 'boolean', default: false },
          { name: 'resolved_by', type: 'uuid', isNullable: true },
          { name: 'resolved_at', type: 'timestamptz', isNullable: true },
          { name: 'created_by', type: 'uuid', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('comments', [
      new TableForeignKey({
        columnNames: ['board_id'],
        referencedTableName: 'boards',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['parent_id'],
        referencedTableName: 'comments',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['created_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
      new TableForeignKey({
        columnNames: ['resolved_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    ]);

    await queryRunner.createIndices('comments', [
      new TableIndex({ name: 'idx_comments_board', columnNames: ['board_id'] }),
      new TableIndex({ name: 'idx_comments_parent', columnNames: ['parent_id'] }),
      new TableIndex({ name: 'idx_comments_element', columnNames: ['element_id'] }),
    ]);

    // ========================================
    // COMMENT REACTIONS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'comment_reactions',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'comment_id', type: 'uuid', isNullable: false },
          { name: 'user_id', type: 'uuid', isNullable: false },
          { name: 'emoji', type: 'varchar', length: '50', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('comment_reactions', [
      new TableForeignKey({
        columnNames: ['comment_id'],
        referencedTableName: 'comments',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    ]);

    await queryRunner.createIndex('comment_reactions', new TableIndex({
      name: 'idx_comment_reactions_unique',
      columnNames: ['comment_id', 'user_id', 'emoji'],
      isUnique: true,
    }));

    // ========================================
    // ATTACHMENTS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'attachments',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'board_id', type: 'uuid', isNullable: false },
          { name: 'element_id', type: 'varchar', length: '100', isNullable: true },
          { name: 'filename', type: 'varchar', length: '500', isNullable: false },
          { name: 'original_name', type: 'varchar', length: '500', isNullable: false },
          { name: 'mime_type', type: 'varchar', length: '100', isNullable: false },
          { name: 'size', type: 'bigint', isNullable: false },
          { name: 'url', type: 'varchar', length: '1000', isNullable: false },
          { name: 'thumbnail_url', type: 'varchar', length: '1000', isNullable: true },
          { name: 'metadata', type: 'jsonb', default: "'{}'" },
          { name: 'version', type: 'integer', default: 1 },
          { name: 'created_by', type: 'uuid', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('attachments', [
      new TableForeignKey({
        columnNames: ['board_id'],
        referencedTableName: 'boards',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['created_by'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'RESTRICT',
      }),
    ]);

    await queryRunner.createIndices('attachments', [
      new TableIndex({ name: 'idx_attachments_board', columnNames: ['board_id'] }),
      new TableIndex({ name: 'idx_attachments_element', columnNames: ['element_id'] }),
    ]);

    // ========================================
    // AUDIT LOGS
    // ========================================
    await queryRunner.createTable(
      new Table({
        name: 'audit_logs',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, generationStrategy: 'uuid', default: 'uuid_generate_v4()' },
          { name: 'user_id', type: 'uuid', isNullable: true },
          { name: 'workspace_id', type: 'uuid', isNullable: true },
          { name: 'board_id', type: 'uuid', isNullable: true },
          { name: 'action', type: 'varchar', length: '100', isNullable: false },
          { name: 'entity_type', type: 'varchar', length: '50', isNullable: false },
          { name: 'entity_id', type: 'varchar', length: '100', isNullable: true },
          { name: 'old_value', type: 'jsonb', isNullable: true },
          { name: 'new_value', type: 'jsonb', isNullable: true },
          { name: 'ip_address', type: 'varchar', length: '45', isNullable: true },
          { name: 'user_agent', type: 'text', isNullable: true },
          { name: 'metadata', type: 'jsonb', default: "'{}'" },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKeys('audit_logs', [
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
      new TableForeignKey({
        columnNames: ['workspace_id'],
        referencedTableName: 'workspaces',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
      new TableForeignKey({
        columnNames: ['board_id'],
        referencedTableName: 'boards',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    ]);

    await queryRunner.createIndices('audit_logs', [
      new TableIndex({ name: 'idx_audit_logs_user', columnNames: ['user_id'] }),
      new TableIndex({ name: 'idx_audit_logs_board', columnNames: ['board_id'] }),
      new TableIndex({ name: 'idx_audit_logs_action', columnNames: ['action'] }),
      new TableIndex({ name: 'idx_audit_logs_created_at', columnNames: ['created_at'] }),
    ]);

    // ========================================
    // TRIGGER: Auto-update updated_at
    // ========================================
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ language 'plpgsql';
    `);

    const tablesWithUpdatedAt = ['users', 'workspaces', 'folders', 'boards', 'comments', 'auth_accounts', 'sessions'];
    for (const table of tablesWithUpdatedAt) {
      await queryRunner.query(`
        CREATE TRIGGER trigger_update_${table}_updated_at
          BEFORE UPDATE ON "${table}"
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `);
    }
  }

  public async down(queryQueryRunner: QueryRunner): Promise<void> {
    const tables = [
      'audit_logs', 'comment_reactions', 'comments', 'attachments',
      'board_invites', 'collaborators', 'board_versions', 'boards',
      'folders', 'workspace_members', 'workspaces', 'sessions',
      'auth_accounts', 'users',
    ];
    for (const table of tables) {
      await queryRunner.dropTable(table, true, true, true);
    }
    await queryRunner.query(`DROP FUNCTION IF EXISTS update_updated_at_column()`);
  }
}
