import { Injectable, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, In, Not } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Workspace } from './entities/workspace.entity';
import { WorkspaceMember } from './entities/workspace-member.entity';
import { Folder } from './entities/folder.entity';
import { Board } from '../boards/entities/board.entity';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { CreateFolderDto } from './dto/create-folder.dto';
import { UpdateFolderDto } from './dto/update-folder.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';

@Injectable()
export class WorkspacesService {
  constructor(
    @InjectRepository(Workspace)
    private readonly workspaceRepo: Repository<Workspace>,
    @InjectRepository(WorkspaceMember)
    private readonly memberRepo: Repository<WorkspaceMember>,
    @InjectRepository(Folder)
    private readonly folderRepo: Repository<Folder>,
    @InjectRepository(Board)
    private readonly boardRepo: Repository<Board>,
  ) {}

  // ========================================
  // Workspace CRUD
  // ========================================

  async create(userId: string, dto: CreateWorkspaceDto): Promise<Workspace> {
    const slug = dto.slug || this.slugify(dto.name);

    const existing = await this.workspaceRepo.findOne({ where: { slug } });
    if (existing) {
      throw new ConflictException('Workspace slug already taken');
    }

    const workspace = this.workspaceRepo.create({
      id: uuidv4(),
      name: dto.name,
      slug,
      description: dto.description || null,
      plan: 'free',
      settings: {
        defaultBoardVisibility: 'private',
        allowGuestAccess: false,
        requireApproval: false,
        customDomain: null,
        branding: { primaryColor: '#3b82f6', logoUrl: null, faviconUrl: null },
      },
      storageUsed: 0,
      storageLimit: 1073741824,
      createdById: userId,
    });

    const saved = await this.workspaceRepo.save(workspace);

    const member = this.memberRepo.create({
      id: uuidv4(),
      workspaceId: saved.id,
      userId,
      role: 'owner',
      invitedById: null,
    });
    await this.memberRepo.save(member);

    return saved;
  }

  async findAllByUser(userId: string): Promise<Workspace[]> {
    return this.workspaceRepo
      .createQueryBuilder('workspace')
      .leftJoinAndSelect('workspace.members', 'member')
      .where('member.user_id = :userId', { userId })
      .orderBy('workspace.created_at', 'DESC')
      .getMany();
  }

  async findOne(workspaceId: string, userId: string): Promise<Workspace> {
    const workspace = await this.workspaceRepo.findOne({
      where: { id: workspaceId },
      relations: ['members', 'folders', 'boards'],
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    const isMember = workspace.members?.some((m) => m.userId === userId);
    if (!isMember) {
      throw new ForbiddenException('Access denied');
    }

    return workspace;
  }

  async update(workspaceId: string, userId: string, dto: UpdateWorkspaceDto): Promise<Workspace> {
    const workspace = await this.findOne(workspaceId, userId);

    const membership = await this.memberRepo.findOne({
      where: { workspaceId, userId },
    });
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      throw new ForbiddenException('Only owners and admins can update workspace');
    }

    if (dto.name) workspace.name = dto.name;
    if (dto.description !== undefined) workspace.description = dto.description;
    if (dto.logoUrl !== undefined) workspace.logoUrl = dto.logoUrl;
    if (dto.slug) {
      const existing = await this.workspaceRepo.findOne({ where: { slug: dto.slug } });
      if (existing && existing.id !== workspaceId) {
        throw new ConflictException('Slug already taken');
      }
      workspace.slug = dto.slug;
    }
    if (dto.settings) {
      workspace.settings = { ...workspace.settings, ...dto.settings };
    }

    return this.workspaceRepo.save(workspace);
  }

  async delete(workspaceId: string, userId: string): Promise<void> {
    const workspace = await this.findOne(workspaceId, userId);
    if (workspace.createdById !== userId) {
      throw new ForbiddenException('Only the workspace owner can delete');
    }
    await this.workspaceRepo.softDelete(workspaceId);
  }

  async getWorkspaceStats(workspaceId: string, userId: string): Promise<{
    boardCount: number;
    memberCount: number;
    storageUsed: number;
    recentBoards: Board[];
  }> {
    await this.findOne(workspaceId, userId);

    const boardCount = await this.boardRepo.count({
      where: { workspaceId, status: Not('deleted') },
    });
    const memberCount = await this.memberRepo.count({ where: { workspaceId } });
    const workspace = await this.workspaceRepo.findOne({ where: { id: workspaceId } });
    const recentBoards = await this.boardRepo.find({
      where: { workspaceId, status: 'active' },
      order: { lastEditedAt: 'DESC' },
      take: 5,
    });

    return {
      boardCount,
      memberCount,
      storageUsed: workspace?.storageUsed || 0,
      recentBoards,
    };
  }

  // ========================================
  // Member Management
  // ========================================

  async getMembers(workspaceId: string, userId: string): Promise<WorkspaceMember[]> {
    await this.findOne(workspaceId, userId);
    return this.memberRepo.find({
      where: { workspaceId },
      order: { joinedAt: 'ASC' },
    });
  }

  async inviteMember(
    workspaceId: string, inviterId: string, dto: InviteMemberDto,
  ): Promise<WorkspaceMember> {
    const workspace = await this.findOne(workspaceId, inviterId);

    const membership = await this.memberRepo.findOne({
      where: { workspaceId, userId: inviterId },
    });
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      throw new ForbiddenException('Only owners and admins can invite members');
    }

    const existing = await this.memberRepo.findOne({
      where: { workspaceId, userId: dto.userId },
    });
    if (existing) {
      throw new ConflictException('User is already a member');
    }

    const member = this.memberRepo.create({
      id: uuidv4(),
      workspaceId,
      userId: dto.userId,
      role: dto.role || 'member',
      invitedById: inviterId,
    });

    return this.memberRepo.save(member);
  }

  async updateMemberRole(
    workspaceId: string, adminId: string, dto: UpdateMemberRoleDto,
  ): Promise<WorkspaceMember> {
    await this.findOne(workspaceId, adminId);

    const adminMembership = await this.memberRepo.findOne({
      where: { workspaceId, userId: adminId },
    });
    if (!adminMembership || (adminMembership.role !== 'owner' && adminMembership.role !== 'admin')) {
      throw new ForbiddenException('Only owners and admins can change roles');
    }

    const targetMember = await this.memberRepo.findOne({
      where: { workspaceId, userId: dto.userId },
    });
    if (!targetMember) {
      throw new NotFoundException('Member not found');
    }

    // Only owner can assign owner role
    if (dto.role === 'owner' && adminMembership.role !== 'owner') {
      throw new ForbiddenException('Only the owner can assign owner role');
    }

    // Prevent removing the last owner
    if (targetMember.role === 'owner' && dto.role !== 'owner') {
      const ownerCount = await this.memberRepo.count({
        where: { workspaceId, role: 'owner' },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the last owner');
      }
    }

    targetMember.role = dto.role;
    return this.memberRepo.save(targetMember);
  }

  async removeMember(workspaceId: string, adminId: string, targetUserId: string): Promise<void> {
    await this.findOne(workspaceId, adminId);

    const adminMembership = await this.memberRepo.findOne({
      where: { workspaceId, userId: adminId },
    });
    if (!adminMembership || (adminMembership.role !== 'owner' && adminMembership.role !== 'admin')) {
      throw new ForbiddenException('Only owners and admins can remove members');
    }

    const targetMember = await this.memberRepo.findOne({
      where: { workspaceId, userId: targetUserId },
    });
    if (!targetMember) {
      throw new NotFoundException('Member not found');
    }

    // Cannot remove the last owner
    if (targetMember.role === 'owner') {
      const ownerCount = await this.memberRepo.count({
        where: { workspaceId, role: 'owner' },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Cannot remove the last owner');
      }
    }

    await this.memberRepo.remove(targetMember);
  }

  async leaveWorkspace(workspaceId: string, userId: string): Promise<void> {
    const member = await this.memberRepo.findOne({
      where: { workspaceId, userId },
    });
    if (!member) {
      throw new NotFoundException('Not a member of this workspace');
    }

    // If owner, check if there are other owners
    if (member.role === 'owner') {
      const ownerCount = await this.memberRepo.count({
        where: { workspaceId, role: 'owner' },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('Transfer ownership before leaving');
      }
    }

    await this.memberRepo.remove(member);
  }

  // ========================================
  // Folder CRUD
  // ========================================

  async getFolders(workspaceId: string, userId: string): Promise<Folder[]> {
    await this.findOne(workspaceId, userId);
    return this.folderRepo.find({
      where: { workspaceId },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  async getFolderTree(workspaceId: string, userId: string): Promise<Folder[]> {
    await this.findOne(workspaceId, userId);
    const allFolders = await this.folderRepo.find({
      where: { workspaceId },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
    return this.buildFolderTree(allFolders);
  }

  async createFolder(workspaceId: string, userId: string, dto: CreateFolderDto): Promise<Folder> {
    await this.findOne(workspaceId, userId);

    const maxOrder = await this.folderRepo
      .createQueryBuilder('folder')
      .where('folder.workspace_id = :workspaceId', { workspaceId })
      .select('MAX(folder.sort_order)', 'maxOrder')
      .getRawOne();

    const folder = this.folderRepo.create({
      id: uuidv4(),
      workspaceId,
      parentId: dto.parentId || null,
      name: dto.name,
      color: dto.color || null,
      icon: dto.icon || null,
      sortOrder: (maxOrder?.maxOrder ?? -1) + 1,
      createdById: userId,
    });

    return this.folderRepo.save(folder);
  }

  async updateFolder(
    workspaceId: string, folderId: string, userId: string, dto: UpdateFolderDto,
  ): Promise<Folder> {
    await this.findOne(workspaceId, userId);

    const folder = await this.folderRepo.findOne({
      where: { id: folderId, workspaceId },
    });
    if (!folder) {
      throw new NotFoundException('Folder not found');
    }

    if (dto.name !== undefined) folder.name = dto.name;
    if (dto.color !== undefined) folder.color = dto.color;
    if (dto.icon !== undefined) folder.icon = dto.icon;
    if (dto.parentId !== undefined) folder.parentId = dto.parentId;
    if (dto.sortOrder !== undefined) folder.sortOrder = dto.sortOrder;

    return this.folderRepo.save(folder);
  }

  async deleteFolder(workspaceId: string, folderId: string, userId: string): Promise<void> {
    await this.findOne(workspaceId, userId);

    const folder = await this.folderRepo.findOne({
      where: { id: folderId, workspaceId },
    });
    if (!folder) {
      throw new NotFoundException('Folder not found');
    }

    // Move boards in this folder to root
    await this.boardRepo.update(
      { folderId, workspaceId },
      { folderId: null },
    );

    // Move child folders to parent
    await this.folderRepo.update(
      { parentId: folderId, workspaceId },
      { parentId: folder.parentId },
    );

    await this.folderRepo.remove(folder);
  }

  async moveFolder(
    workspaceId: string, folderId: string, targetParentId: string | null, userId: string,
  ): Promise<Folder> {
    await this.findOne(workspaceId, userId);

    const folder = await this.folderRepo.findOne({
      where: { id: folderId, workspaceId },
    });
    if (!folder) {
      throw new NotFoundException('Folder not found');
    }

    // Prevent moving a folder into itself or its descendants
    if (targetParentId) {
      const isDescendant = await this.isDescendant(folderId, targetParentId, workspaceId);
      if (isDescendant) {
        throw new BadRequestException('Cannot move a folder into its own descendant');
      }
    }

    folder.parentId = targetParentId;
    return this.folderRepo.save(folder);
  }

  // ========================================
  // Board operations within workspace
  // ========================================

  async getBoardsInWorkspace(
    workspaceId: string, userId: string, options?: {
      folderId?: string | null;
      status?: string;
      search?: string;
      sortBy?: 'title' | 'lastEdited' | 'created';
      sortOrder?: 'ASC' | 'DESC';
      page?: number;
      limit?: number;
    },
  ): Promise<{ boards: Board[]; total: number }> {
    await this.findOne(workspaceId, userId);

    const {
      folderId, status = 'active', search,
      sortBy = 'lastEdited', sortOrder = 'DESC',
      page = 1, limit = 20,
    } = options || {};

    const qb = this.boardRepo
      .createQueryBuilder('board')
      .where('board.workspace_id = :workspaceId', { workspaceId })
      .andWhere('board.status = :status', { status });

    if (folderId !== undefined) {
      if (folderId === null) {
        qb.andWhere('board.folder_id IS NULL');
      } else {
        qb.andWhere('board.folder_id = :folderId', { folderId });
      }
    }

    if (search) {
      qb.andWhere(
        '(board.title ILIKE :search OR board.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    const sortColumn = sortBy === 'title' ? 'board.title'
      : sortBy === 'created' ? 'board.created_at'
      : 'board.last_edited_at';

    qb.orderBy(sortColumn, sortOrder)
      .skip((page - 1) * limit)
      .take(limit);

    const [boards, total] = await qb.getManyAndCount();
    return { boards, total };
  }

  async moveBoardToFolder(
    workspaceId: string, boardId: string, folderId: string | null, userId: string,
  ): Promise<Board> {
    await this.findOne(workspaceId, userId);

    const board = await this.boardRepo.findOne({
      where: { id: boardId, workspaceId },
    });
    if (!board) {
      throw new NotFoundException('Board not found');
    }

    if (folderId) {
      const folder = await this.folderRepo.findOne({
        where: { id: folderId, workspaceId },
      });
      if (!folder) {
        throw new NotFoundException('Folder not found');
      }
    }

    board.folderId = folderId;
    return this.boardRepo.save(board);
  }

  async moveBoardToWorkspace(
    boardId: string, sourceWorkspaceId: string, targetWorkspaceId: string, userId: string,
  ): Promise<Board> {
    // Verify access to both workspaces
    await this.findOne(sourceWorkspaceId, userId);
    await this.findOne(targetWorkspaceId, userId);

    const board = await this.boardRepo.findOne({
      where: { id: boardId, workspaceId: sourceWorkspaceId },
    });
    if (!board) {
      throw new NotFoundException('Board not found');
    }

    board.workspaceId = targetWorkspaceId;
    board.folderId = null;
    return this.boardRepo.save(board);
  }

  // ========================================
  // Helpers
  // ========================================

  private buildFolderTree(folders: Folder[]): Folder[] {
    const map = new Map<string, Folder>();
    const roots: Folder[] = [];

    for (const folder of folders) {
      map.set(folder.id, { ...folder, children: [] } as any);
    }

    for (const folder of folders) {
      const node = map.get(folder.id)!;
      if (folder.parentId && map.has(folder.parentId)) {
        const parent = map.get(folder.parentId)!;
        (parent as any).children = (parent as any).children || [];
        (parent as any).children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }

  private async isDescendant(
    folderId: string, targetId: string, workspaceId: string,
  ): Promise<boolean> {
    if (folderId === targetId) return true;

    const children = await this.folderRepo.find({
      where: { parentId: folderId, workspaceId },
    });

    for (const child of children) {
      if (await this.isDescendant(child.id, targetId, workspaceId)) {
        return true;
      }
    }

    return false;
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 50);
  }
}
