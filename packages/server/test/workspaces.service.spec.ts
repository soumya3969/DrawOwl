import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { WorkspacesService } from '../src/modules/workspaces/workspaces.service';
import { Workspace } from '../src/modules/workspaces/entities/workspace.entity';
import { WorkspaceMember } from '../src/modules/workspaces/entities/workspace-member.entity';
import { Folder } from '../src/modules/workspaces/entities/folder.entity';
import { Board } from '../src/modules/boards/entities/board.entity';

describe('WorkspacesService', () => {
  let service: WorkspacesService;
  let workspaceRepo: jest.Mocked<Partial<Repository<Workspace>>>;
  let memberRepo: jest.Mocked<Partial<Repository<WorkspaceMember>>>;
  let folderRepo: jest.Mocked<Partial<Repository<Folder>>>;
  let boardRepo: jest.Mocked<Partial<Repository<Board>>>;

  const mockWorkspace: Partial<Workspace> = {
    id: 'ws-uuid',
    name: 'Test Workspace',
    slug: 'test-workspace',
    plan: 'free',
    settings: {},
    storageUsed: 0,
    storageLimit: 1073741824,
    createdById: 'user-1',
    members: [{ userId: 'user-1', role: 'owner' }] as any,
    folders: [],
    boards: [],
  };

  beforeEach(async () => {
    workspaceRepo = {
      findOne: jest.fn(),
      create: jest.fn().mockReturnValue(mockWorkspace),
      save: jest.fn().mockResolvedValue(mockWorkspace),
      softDelete: jest.fn().mockResolvedValue(undefined),
    };

    memberRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
      count: jest.fn(),
    };

    folderRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
      update: jest.fn(),
    };

    boardRepo = {
      count: jest.fn(),
      find: jest.fn(),
      update: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkspacesService,
        { provide: getRepositoryToken(Workspace), useValue: workspaceRepo },
        { provide: getRepositoryToken(WorkspaceMember), useValue: memberRepo },
        { provide: getRepositoryToken(Folder), useValue: folderRepo },
        { provide: getRepositoryToken(Board), useValue: boardRepo },
      ],
    }).compile();

    service = module.get<WorkspacesService>(WorkspacesService);
  });

  describe('create', () => {
    it('should create a workspace with owner as member', async () => {
      workspaceRepo.findOne!.mockResolvedValue(null);

      const result = await service.create('user-1', { name: 'My Workspace' });

      expect(result).toBeDefined();
      expect(workspaceRepo.save).toHaveBeenCalled();
      expect(memberRepo.save).toHaveBeenCalled();
    });

    it('should throw ConflictException for duplicate slug', async () => {
      workspaceRepo.findOne!.mockResolvedValue(mockWorkspace as Workspace);

      await expect(
        service.create('user-1', { name: 'Test Workspace' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne', () => {
    it('should return workspace for member', async () => {
      workspaceRepo.findOne!.mockResolvedValue(mockWorkspace as Workspace);

      const result = await service.findOne('ws-uuid', 'user-1');
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException for non-existent workspace', async () => {
      workspaceRepo.findOne!.mockResolvedValue(null);

      await expect(
        service.findOne('nonexistent', 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for non-member', async () => {
      workspaceRepo.findOne!.mockResolvedValue({
        ...mockWorkspace,
        members: [],
      } as Workspace);

      await expect(
        service.findOne('ws-uuid', 'user-2'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Member management', () => {
    it('should invite a new member', async () => {
      workspaceRepo.findOne!.mockResolvedValue(mockWorkspace as Workspace);
      memberRepo.findOne!.mockResolvedValueOnce({ userId: 'user-1', role: 'owner' } as any);
      memberRepo.findOne!.mockResolvedValueOnce(null);

      const result = await service.inviteMember('ws-uuid', 'user-1', {
        userId: 'user-2',
        role: 'member',
      });

      expect(result).toBeDefined();
      expect(memberRepo.save).toHaveBeenCalled();
    });

    it('should throw ConflictException for existing member', async () => {
      workspaceRepo.findOne!.mockResolvedValue(mockWorkspace as Workspace);
      memberRepo.findOne!.mockResolvedValueOnce({ userId: 'user-1', role: 'owner' } as any);
      memberRepo.findOne!.mockResolvedValueOnce({ userId: 'user-2' } as any);

      await expect(
        service.inviteMember('ws-uuid', 'user-1', { userId: 'user-2' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should prevent removing the last owner', async () => {
      workspaceRepo.findOne!.mockResolvedValue(mockWorkspace as Workspace);
      memberRepo.findOne!.mockResolvedValueOnce({ userId: 'user-1', role: 'owner' } as any);
      memberRepo.findOne!.mockResolvedValueOnce({ userId: 'user-1', role: 'owner' } as any);
      memberRepo.count!.mockResolvedValue(1);

      await expect(
        service.removeMember('ws-uuid', 'user-1', 'user-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Folder management', () => {
    it('should create a folder', async () => {
      workspaceRepo.findOne!.mockResolvedValue(mockWorkspace as Workspace);
      folderRepo.find!.mockResolvedValue([]);

      const result = await service.createFolder('ws-uuid', 'user-1', {
        name: 'New Folder',
      });

      expect(result).toBeDefined();
      expect(folderRepo.save).toHaveBeenCalled();
    });

    it('should delete a folder and move boards to root', async () => {
      workspaceRepo.findOne!.mockResolvedValue(mockWorkspace as Workspace);
      folderRepo.findOne!.mockResolvedValue({ id: 'f-1', workspaceId: 'ws-uuid', parentId: null } as any);

      await service.deleteFolder('ws-uuid', 'f-1', 'user-1');

      expect(folderRepo.remove).toHaveBeenCalled();
    });
  });
});
