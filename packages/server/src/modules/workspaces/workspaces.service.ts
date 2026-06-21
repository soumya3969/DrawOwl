import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Workspace } from './entities/workspace.entity';
import { WorkspaceMember } from './entities/workspace-member.entity';
import { Folder } from './entities/folder.entity';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';

@Injectable()
export class WorkspacesService {
  constructor(
    @InjectRepository(Workspace)
    private readonly workspaceRepo: Repository<Workspace>,
    @InjectRepository(WorkspaceMember)
    private readonly memberRepo: Repository<WorkspaceMember>,
    @InjectRepository(Folder)
    private readonly folderRepo: Repository<Folder>,
  ) {}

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
      storageLimit: 1073741824, // 1GB
      createdById: userId,
    });

    const saved = await this.workspaceRepo.save(workspace);

    // Add creator as owner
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
      .leftJoin('workspace.members', 'member')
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

  async update(workspaceId: string, userId: string, dto: Partial<CreateWorkspaceDto>): Promise<Workspace> {
    const workspace = await this.findOne(workspaceId, userId);

    const membership = await this.memberRepo.findOne({
      where: { workspaceId, userId },
    });
    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin')) {
      throw new ForbiddenException('Only owners and admins can update workspace');
    }

    if (dto.name) workspace.name = dto.name;
    if (dto.description !== undefined) workspace.description = dto.description;
    if (dto.slug) {
      const existing = await this.workspaceRepo.findOne({ where: { slug: dto.slug } });
      if (existing && existing.id !== workspaceId) {
        throw new ConflictException('Slug already taken');
      }
      workspace.slug = dto.slug;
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

  async getFolders(workspaceId: string, userId: string): Promise<Folder[]> {
    await this.findOne(workspaceId, userId);
    return this.folderRepo.find({
      where: { workspaceId, parentId: null },
      order: { sortOrder: 'ASC' },
    });
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 50);
  }
}
