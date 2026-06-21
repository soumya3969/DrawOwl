// ============================================================
// DrawFlow Version History Service
// Manages board snapshots, restore, compare, auto-save
// ============================================================

import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { BoardVersion } from '../boards/entities/board-version.entity';
import { Board } from '../boards/entities/board.entity';

export interface CreateVersionDto {
  boardId: string;
  snapshot: Record<string, unknown>;
  summary?: string;
  createdBy: string;
}

export interface VersionComparison {
  added: any[];
  removed: any[];
  modified: any[];
}

@Injectable()
export class VersionsService {
  constructor(
    @InjectRepository(BoardVersion)
    private readonly versionRepo: Repository<BoardVersion>,
    @InjectRepository(Board)
    private readonly boardRepo: Repository<Board>,
  ) {}

  // ========================================
  // Version CRUD
  // ========================================

  async create(dto: CreateVersionDto): Promise<BoardVersion> {
    const board = await this.boardRepo.findOne({ where: { id: dto.boardId } });
    if (!board) {
      throw new NotFoundException('Board not found');
    }

    const version = this.versionRepo.create({
      id: uuidv4(),
      boardId: dto.boardId,
      version: board.version,
      snapshot: dto.snapshot,
      summary: dto.summary || `Version ${board.version}`,
      createdById: dto.createdBy,
    });

    const saved = await this.versionRepo.save(version);

    // Increment board version
    board.version += 1;
    await this.boardRepo.save(board);

    return saved;
  }

  async findByBoard(boardId: string, options?: {
    page?: number;
    limit?: number;
  }): Promise<{ versions: BoardVersion[]; total: number }> {
    const { page = 1, limit = 20 } = options || {};

    const [versions, total] = await this.versionRepo.findAndCount({
      where: { boardId },
      order: { version: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { versions, total };
  }

  async findOne(versionId: string): Promise<BoardVersion> {
    const version = await this.versionRepo.findOne({
      where: { id: versionId },
    });

    if (!version) {
      throw new NotFoundException('Version not found');
    }

    return version;
  }

  async getByVersionNumber(boardId: string, versionNumber: number): Promise<BoardVersion | null> {
    return this.versionRepo.findOne({
      where: { boardId, version: versionNumber },
    });
  }

  // ========================================
  // Restore
  // ========================================

  async restore(versionId: string, userId: string): Promise<Board> {
    const version = await this.findOne(versionId);

    const board = await this.boardRepo.findOne({
      where: { id: version.boardId },
      relations: ['collaborators'],
    });

    if (!board) {
      throw new NotFoundException('Board not found');
    }

    // Check edit permission
    const canEdit = board.createdById === userId ||
      board.collaborators?.some((c) => c.userId === userId && (c.role === 'owner' || c.role === 'editor'));

    if (!canEdit) {
      throw new ForbiddenException('No edit access');
    }

    // Save current state as a new version before restoring
    const currentVersion = this.versionRepo.create({
      id: uuidv4(),
      boardId: board.id,
      version: board.version,
      snapshot: board.content,
      summary: `Auto-save before restore to v${version.version}`,
      createdById: userId,
    });
    await this.versionRepo.save(currentVersion);

    // Restore the old version
    board.content = version.snapshot;
    board.version += 1;
    board.lastEditedById = userId;
    board.lastEditedAt = new Date().toISOString();

    return this.boardRepo.save(board);
  }

  // ========================================
  // Compare versions
  // ========================================

  async compare(versionId1: string, versionId2: string): Promise<VersionComparison> {
    const v1 = await this.findOne(versionId1);
    const v2 = await this.findOne(versionId2);

    const elements1 = (v1.snapshot.elements || []) as any[];
    const elements2 = (v2.snapshot.elements || []) as any[];

    const map1 = new Map(elements1.map((e) => [e.id, e]));
    const map2 = new Map(elements2.map((e) => [e.id, e]));

    const added = elements2.filter((e) => !map1.has(e.id));
    const removed = elements1.filter((e) => !map2.has(e.id));
    const modified = elements2.filter((e) => {
      const old = map1.get(e.id);
      return old && JSON.stringify(old) !== JSON.stringify(e);
    });

    return { added, removed, modified };
  }

  // ========================================
  // Auto-save
  // ========================================

  async autoSave(boardId: string, userId: string, content: Record<string, unknown>): Promise<BoardVersion | null> {
    // Check if there's a recent auto-save (within last 5 minutes)
    const recentVersion = await this.versionRepo
      .createQueryBuilder('version')
      .where('version.board_id = :boardId', { boardId })
      .andWhere('version.summary LIKE :pattern', { pattern: '%Auto-save%' })
      .andWhere('version.created_at > :cutoff', {
        cutoff: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      })
      .orderBy('version.created_at', 'DESC')
      .getOne();

    if (recentVersion) {
      // Update the recent auto-save instead of creating a new one
      recentVersion.snapshot = content;
      return this.versionRepo.save(recentVersion);
    }

    // Create new auto-save version
    const board = await this.boardRepo.findOne({ where: { id: boardId } });
    if (!board) return null;

    const version = this.versionRepo.create({
      id: uuidv4(),
      boardId,
      version: board.version,
      snapshot: content,
      summary: `Auto-save v${board.version}`,
      createdById: userId,
    });

    return this.versionRepo.save(version);
  }

  // ========================================
  // Cleanup
  // ========================================

  async cleanup(boardId: string, keepCount: number = 50): Promise<number> {
    // Keep only the last N versions per board
    const versions = await this.versionRepo.find({
      where: { boardId },
      order: { version: 'DESC' },
    });

    if (versions.length <= keepCount) return 0;

    const toDelete = versions.slice(keepCount);
    const result = await this.versionRepo.remove(toDelete);
    return result.length;
  }

  async cleanupOld(daysToKeep: number = 90): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await this.versionRepo.delete({
      createdAt: LessThan(cutoffDate.toISOString()),
    });

    return result.affected || 0;
  }
}
