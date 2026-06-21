// ============================================================
// DrawFlow Audit Logging Service
// Tracks all board/workspace/user actions for compliance
// ============================================================

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { AuditLog } from './entities/audit-log.entity';

export interface AuditEntry {
  userId?: string | null;
  workspaceId?: string | null;
  boardId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AuditQueryOptions {
  workspaceId?: string;
  boardId?: string;
  userId?: string;
  action?: string;
  entityType?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async log(entry: AuditEntry): Promise<AuditLog> {
    const log = this.auditRepo.create({
      id: uuidv4(),
      userId: entry.userId,
      workspaceId: entry.workspaceId,
      boardId: entry.boardId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      oldValue: entry.oldValue,
      newValue: entry.newValue,
      ipAddress: entry.ipAddress,
      userAgent: entry.userAgent,
      metadata: entry.metadata || {},
    });

    return this.auditRepo.save(log);
  }

  async query(options: AuditQueryOptions): Promise<{ logs: AuditLog[]; total: number }> {
    const {
      workspaceId, boardId, userId, action, entityType,
      startDate, endDate, page = 1, limit = 50,
    } = options;

    const qb = this.auditRepo.createQueryBuilder('audit');

    if (workspaceId) {
      qb.andWhere('audit.workspace_id = :workspaceId', { workspaceId });
    }
    if (boardId) {
      qb.andWhere('audit.board_id = :boardId', { boardId });
    }
    if (userId) {
      qb.andWhere('audit.user_id = :userId', { userId });
    }
    if (action) {
      qb.andWhere('audit.action = :action', { action });
    }
    if (entityType) {
      qb.andWhere('audit.entity_type = :entityType', { entityType });
    }
    if (startDate) {
      qb.andWhere('audit.created_at >= :startDate', { startDate });
    }
    if (endDate) {
      qb.andWhere('audit.created_at <= :endDate', { endDate });
    }

    qb.orderBy('audit.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [logs, total] = await qb.getManyAndCount();
    return { logs, total };
  }

  async getBoardActivity(boardId: string, limit: number = 50): Promise<AuditLog[]> {
    return this.auditRepo.find({
      where: { boardId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async getWorkspaceActivity(workspaceId: string, limit: number = 50): Promise<AuditLog[]> {
    return this.auditRepo.find({
      where: { workspaceId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async getUserActivity(userId: string, limit: number = 50): Promise<AuditLog[]> {
    return this.auditRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
    });
  }

  async cleanup(daysToKeep: number = 90): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await this.auditRepo.delete({
      createdAt: LessThan(cutoffDate.toISOString()),
    });

    return result.affected || 0;
  }
}
