import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { BoardsService } from '../src/modules/boards/boards.service';
import { Board } from '../src/modules/boards/entities/board.entity';
import { BoardVersion } from '../src/modules/boards/entities/board-version.entity';
import { Collaborator } from '../src/modules/boards/entities/collaborator.entity';
import { Workspace } from '../src/modules/workspaces/entities/workspace.entity';

describe('BoardsService', () => {
  let service: BoardsService;
  let boardRepo: jest.Mocked<Partial<Repository<Board>>>;
  let workspaceRepo: jest.Mocked<Partial<Repository<Workspace>>>;
  let collaboratorRepo: jest.Mocked<Partial<Repository<Collaborator>>>;

  const mockWorkspace: Partial<Workspace> = {
    id: 'workspace-uuid',
    name: 'Test Workspace',
    slug: 'test-workspace',
  };

  const mockBoard: Partial<Board> = {
    id: 'board-uuid',
    workspaceId: 'workspace-uuid',
    title: 'Test Board',
    description: 'Test Description',
    content: { version: '1.0', elements: [], layers: [], settings: {} },
    settings: {},
    visibility: 'private',
    status: 'active',
    version: 1,
    createdById: 'user-uuid',
    tags: [],
    metadata: {},
  };

  beforeEach(async () => {
    boardRepo = {
      findOne: jest.fn(),
      create: jest.fn().mockReturnValue(mockBoard),
      save: jest.fn().mockResolvedValue(mockBoard),
      find: jest.fn().mockResolvedValue([mockBoard]),
    };

    workspaceRepo = {
      findOne: jest.fn().mockResolvedValue(mockWorkspace),
    };

    collaboratorRepo = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardsService,
        { provide: getRepositoryToken(Board), useValue: boardRepo },
        { provide: getRepositoryToken(BoardVersion), useValue: {} },
        { provide: getRepositoryToken(Collaborator), useValue: collaboratorRepo },
        { provide: getRepositoryToken(Workspace), useValue: workspaceRepo },
      ],
    }).compile();

    service = module.get<BoardsService>(BoardsService);
  });

  describe('create', () => {
    it('should create a new board', async () => {
      const result = await service.create('user-uuid', 'workspace-uuid', {
        title: 'New Board',
      });

      expect(result).toBeDefined();
      expect(boardRepo.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException for invalid workspace', async () => {
      workspaceRepo.findOne!.mockResolvedValue(null);

      await expect(
        service.create('user-uuid', 'invalid-workspace', { title: 'Board' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOne', () => {
    it('should return a board for the owner', async () => {
      boardRepo.findOne!.mockResolvedValue({
        ...mockBoard,
        collaborators: [],
      } as Board);

      const result = await service.findOne('board-uuid', 'user-uuid');
      expect(result).toBeDefined();
    });

    it('should throw NotFoundException for non-existent board', async () => {
      boardRepo.findOne!.mockResolvedValue(null);

      await expect(
        service.findOne('nonexistent', 'user-uuid'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update board title', async () => {
      boardRepo.findOne!.mockResolvedValue({
        ...mockBoard,
        collaborators: [{ userId: 'user-uuid', role: 'owner' }],
      } as any);

      const result = await service.update('board-uuid', 'user-uuid', {
        title: 'Updated Title',
      });

      expect(result).toBeDefined();
    });
  });
});
