import {
  Injectable, NotFoundException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Board } from './entities/board.entity';
import { BoardVersion } from './entities/board-version.entity';
import { Collaborator } from './entities/collaborator.entity';
import { Workspace } from '../workspaces/entities/workspace.entity';
import { CreateBoardDto } from './dto/create-board.dto';
import { UpdateBoardDto } from './dto/update-board.dto';

@Injectable()
export class BoardsService {
  constructor(
    @InjectRepository(Board)
    private readonly boardRepo: Repository<Board>,
    @InjectRepository(BoardVersion)
    private readonly versionRepo: Repository<BoardVersion>,
    @InjectRepository(Collaborator)
    private readonly collaboratorRepo: Repository<Collaborator>,
    @InjectRepository(Workspace)
    private readonly workspaceRepo: Repository<Workspace>,
  ) {}

  async create(userId: string, workspaceId: string, dto: CreateBoardDto): Promise<Board> {
    const workspace = await this.workspaceRepo.findOne({ where: { id: workspaceId } });
    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const board = this.boardRepo.create({
      id: uuidv4(),
      workspaceId,
      folderId: dto.folderId || null,
      title: dto.title,
      description: dto.description || null,
      visibility: dto.visibility || 'private',
      status: 'active',
      version: 1,
      content: {
        version: '1.0',
        elements: [],
        layers: [
          {
            id: uuidv4(),
            name: 'Layer 1',
            isVisible: true,
            isLocked: false,
            zIndex: 0,
            elementIds: [],
          },
        ],
        settings: {
          backgroundColor: '#ffffff',
          grid: { enabled: true, type: 'dots', size: 20, color: '#e5e7eb', opacity: 0.5 },
          zoom: 1,
          scrollX: 0,
          scrollY: 0,
        },
      },
      settings: {
        backgroundColor: '#ffffff',
        gridEnabled: true,
        gridType: 'dots',
        gridSize: 20,
        infiniteCanvas: true,
        darkMode: false,
        showRulers: false,
        showMiniMap: true,
        defaultTool: 'select',
      },
      createdById: userId,
      lastEditedById: userId,
      lastEditedAt: new Date().toISOString(),
    });

    const saved = await this.boardRepo.save(board);

    // Add creator as owner collaborator
    const collab = this.collaboratorRepo.create({
      id: uuidv4(),
      boardId: saved.id,
      userId,
      role: 'owner',
      addedById: userId,
    });
    await this.collaboratorRepo.save(collab);

    return saved;
  }

  async findAllByUser(userId: string, workspaceId: string): Promise<Board[]> {
    return this.boardRepo
      .createQueryBuilder('board')
      .leftJoin('board.collaborators', 'collab')
      .where('board.workspace_id = :workspaceId', { workspaceId })
      .andWhere('(board.created_by = :userId OR collab.user_id = :userId)', { userId })
      .andWhere('board.status != :status', { status: 'deleted' })
      .orderBy('board.last_edited_at', 'DESC', 'NULLS LAST')
      .getMany();
  }

  async findOne(boardId: string, userId: string): Promise<Board> {
    const board = await this.boardRepo.findOne({
      where: { id: boardId },
      relations: ['collaborators', 'collaborators.user'],
    });

    if (!board) {
      throw new NotFoundException('Board not found');
    }

    // Check access
    const hasAccess = board.createdById === userId ||
      board.collaborators?.some((c) => c.userId === userId) ||
      board.visibility === 'public';

    if (!hasAccess) {
      throw new ForbiddenException('Access denied');
    }

    return board;
  }

  async update(boardId: string, userId: string, dto: UpdateBoardDto): Promise<Board> {
    const board = await this.findOne(boardId, userId);

    // Check edit permission
    const canEdit = await this.canEdit(boardId, userId);
    if (!canEdit) {
      throw new ForbiddenException('You do not have edit access');
    }

    // Create version snapshot before updating
    if (dto.content) {
      const version = this.versionRepo.create({
        id: uuidv4(),
        boardId,
        version: board.version,
        snapshot: board.content,
        summary: `Version ${board.version}`,
        createdById: userId,
      });
      await this.versionRepo.save(version);
      board.version += 1;
    }

    // Apply updates
    if (dto.title !== undefined) board.title = dto.title;
    if (dto.description !== undefined) board.description = dto.description;
    if (dto.folderId !== undefined) board.folderId = dto.folderId;
    if (dto.content !== undefined) board.content = dto.content as any;
    if (dto.settings !== undefined) board.settings = dto.settings as any;
    if (dto.visibility !== undefined) board.visibility = dto.visibility;
    if (dto.status !== undefined) board.status = dto.status;
    if (dto.tags !== undefined) board.tags = dto.tags;

    board.lastEditedById = userId;
    board.lastEditedAt = new Date().toISOString();

    if (dto.status === 'archived') {
      board.archivedAt = new Date().toISOString();
    }

    return this.boardRepo.save(board);
  }

  async delete(boardId: string, userId: string): Promise<void> {
    const board = await this.findOne(boardId, userId);
    if (board.createdById !== userId) {
      throw new ForbiddenException('Only the board owner can delete');
    }
    board.status = 'deleted';
    board.deletedAt = new Date().toISOString();
    await this.boardRepo.save(board);
  }

  async duplicate(boardId: string, userId: string, workspaceId: string): Promise<Board> {
    const board = await this.findOne(boardId, userId);
    return this.create(userId, workspaceId, {
      title: `${board.title} (Copy)`,
      description: board.description || undefined,
      folderId: board.folderId || undefined,
      visibility: 'private',
    });
  }

  async duplicateDeep(boardId: string, userId: string, workspaceId: string, folderId?: string | null): Promise<Board> {
    const board = await this.findOne(boardId, userId);

    const newBoard = this.boardRepo.create({
      id: uuidv4(),
      workspaceId,
      folderId: folderId || null,
      title: `${board.title} (Copy)`,
      description: board.description,
      content: JSON.parse(JSON.stringify(board.content)),
      settings: JSON.parse(JSON.stringify(board.settings)),
      visibility: 'private',
      status: 'active',
      version: 1,
      createdById: userId,
      lastEditedById: userId,
      lastEditedAt: new Date().toISOString(),
      tags: [...board.tags],
    });

    const saved = await this.boardRepo.save(newBoard);

    // Add creator as owner collaborator
    const collab = this.collaboratorRepo.create({
      id: uuidv4(),
      boardId: saved.id,
      userId,
      role: 'owner',
      addedById: userId,
    });
    await this.collaboratorRepo.save(collab);

    return saved;
  }

  async getVersions(boardId: string, userId: string): Promise<BoardVersion[]> {
    await this.findOne(boardId, userId); // access check
    return this.versionRepo.find({
      where: { boardId },
      order: { version: 'DESC' },
    });
  }

  async restoreVersion(boardId: string, versionId: string, userId: string): Promise<Board> {
    const board = await this.findOne(boardId, userId);
    const canEdit = await this.canEdit(boardId, userId);
    if (!canEdit) throw new ForbiddenException('No edit access');

    const version = await this.versionRepo.findOne({ where: { id: versionId, boardId } });
    if (!version) throw new NotFoundException('Version not found');

    // Save current as version first
    const newVersion = this.versionRepo.create({
      id: uuidv4(),
      boardId,
      version: board.version,
      snapshot: board.content,
      summary: `Auto-save before restore to v${version.version}`,
      createdById: userId,
    });
    await this.versionRepo.save(newVersion);

    board.content = version.snapshot;
    board.version += 1;
    board.lastEditedById = userId;
    board.lastEditedAt = new Date().toISOString();

    return this.boardRepo.save(board);
  }

  async addCollaborator(
    boardId: string, targetUserId: string, role: string, addedByUserId: string,
  ): Promise<Collaborator> {
    const board = await this.findOne(boardId, addedByUserId);
    const canManage = board.createdById === addedByUserId ||
      await this.isOwner(boardId, addedByUserId);
    if (!canManage) throw new ForbiddenException('Only owners can manage collaborators');

    const existing = await this.collaboratorRepo.findOne({
      where: { boardId, userId: targetUserId },
    });
    if (existing) {
      existing.role = role;
      return this.collaboratorRepo.save(existing);
    }

    const collab = this.collaboratorRepo.create({
      id: uuidv4(),
      boardId,
      userId: targetUserId,
      role,
      addedById: addedByUserId,
    });
    return this.collaboratorRepo.save(collab);
  }

  private async canEdit(boardId: string, userId: string): Promise<boolean> {
    const board = await this.boardRepo.findOne({ where: { id: boardId } });
    if (!board) return false;
    if (board.createdById === userId) return true;

    const collab = await this.collaboratorRepo.findOne({
      where: { boardId, userId },
    });
    return collab?.role === 'owner' || collab?.role === 'editor';
  }

  private async isOwner(boardId: string, userId: string): Promise<boolean> {
    const collab = await this.collaboratorRepo.findOne({
      where: { boardId, userId, role: 'owner' },
    });
    return !!collab;
  }

  // ========================================
  // Sharing & Visibility
  // ========================================

  async updateVisibility(
    boardId: string, userId: string, visibility: string, password?: string,
  ): Promise<Board> {
    const board = await this.findOne(boardId, userId);
    const canManage = board.createdById === userId || await this.isOwner(boardId, userId);
    if (!canManage) throw new ForbiddenException('Only owners can change visibility');

    board.visibility = visibility;

    if (visibility === 'password-protected' && password) {
      const bcrypt = await import('bcrypt');
      board.passwordHash = await bcrypt.hash(password, 12);
    } else if (visibility !== 'password-protected') {
      board.passwordHash = null;
    }

    return this.boardRepo.save(board);
  }

  async verifyBoardAccess(boardId: string, password?: string): Promise<boolean> {
    const board = await this.boardRepo.findOne({ where: { id: boardId } });
    if (!board) return false;

    if (board.visibility === 'public') return true;
    if (board.visibility !== 'password-protected') return false;
    if (!password || !board.passwordHash) return false;

    const bcrypt = await import('bcrypt');
    return bcrypt.compare(password, board.passwordHash);
  }

  async getPublicBoard(boardId: string): Promise<Board | null> {
    const board = await this.boardRepo.findOne({
      where: { id: boardId, visibility: 'public', status: 'active' },
    });
    return board;
  }

  // ========================================
  // Archive / Unarchive
  // ========================================

  async archive(boardId: string, userId: string): Promise<Board> {
    const board = await this.findOne(boardId, userId);
    const canEdit = await this.canEdit(boardId, userId);
    if (!canEdit) throw new ForbiddenException('No edit access');

    board.status = 'archived';
    board.archivedAt = new Date().toISOString();
    return this.boardRepo.save(board);
  }

  async unarchive(boardId: string, userId: string): Promise<Board> {
    const board = await this.findOne(boardId, userId);
    const canEdit = await this.canEdit(boardId, userId);
    if (!canEdit) throw new ForbiddenException('No edit access');

    board.status = 'active';
    board.archivedAt = null;
    return this.boardRepo.save(board);
  }

  async getArchivedBoards(userId: string, workspaceId: string): Promise<Board[]> {
    return this.boardRepo
      .createQueryBuilder('board')
      .leftJoin('board.collaborators', 'collab')
      .where('board.workspace_id = :workspaceId', { workspaceId })
      .andWhere('board.status = :status', { status: 'archived' })
      .andWhere('(board.created_by = :userId OR collab.user_id = :userId)', { userId })
      .orderBy('board.archived_at', 'DESC')
      .getMany();
  }

  // ========================================
  // Enhanced Duplicate (deep copy with content)
  // ========================================

  async duplicateDeep(boardId: string, userId: string, workspaceId: string, folderId?: string | null): Promise<Board> {
    const board = await this.findOne(boardId, userId);

    const newBoard = this.boardRepo.create({
      id: uuidv4(),
      workspaceId,
      folderId: folderId || null,
      title: `${board.title} (Copy)`,
      description: board.description,
      content: JSON.parse(JSON.stringify(board.content)),
      settings: JSON.parse(JSON.stringify(board.settings)),
      visibility: 'private',
      status: 'active',
      version: 1,
      createdById: userId,
      lastEditedById: userId,
      lastEditedAt: new Date().toISOString(),
      tags: [...board.tags],
    });

    const saved = await this.boardRepo.save(newBoard);

    // Add creator as owner collaborator
    const collab = this.collaboratorRepo.create({
      id: uuidv4(),
      boardId: saved.id,
      userId,
      role: 'owner',
      addedById: userId,
    });
    await this.collaboratorRepo.save(collab);

    return saved;
  }

  // ========================================
  // Search
  // ========================================

  async searchBoards(
    userId: string, workspaceId: string, query: string,
  ): Promise<Board[]> {
    return this.boardRepo
      .createQueryBuilder('board')
      .leftJoin('board.collaborators', 'collab')
      .where('board.workspace_id = :workspaceId', { workspaceId })
      .andWhere('(board.created_by = :userId OR collab.user_id = :userId)', { userId })
      .andWhere('board.status != :status', { status: 'deleted' })
      .andWhere(
        '(board.title ILIKE :query OR board.description ILIKE :query OR board.tags::text ILIKE :query)',
        { query: `%${query}%` },
      )
      .orderBy('board.last_edited_at', 'DESC', 'NULLS LAST')
      .getMany();
  }

  // ========================================
  // Board thumbnail
  // ========================================

  async updateThumbnail(boardId: string, userId: string, thumbnailUrl: string): Promise<Board> {
    const board = await this.findOne(boardId, userId);
    const canEdit = await this.canEdit(boardId, userId);
    if (!canEdit) throw new ForbiddenException('No edit access');

    board.thumbnailUrl = thumbnailUrl;
    return this.boardRepo.save(board);
  }
}
