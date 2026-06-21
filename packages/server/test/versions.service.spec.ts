import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { VersionsService } from '../src/modules/versions/versions.service';
import { BoardVersion } from '../src/modules/boards/entities/board-version.entity';
import { Board } from '../src/modules/boards/entities/board.entity';

describe('VersionsService', () => {
  let service: VersionsService;
  let versionRepo: jest.Mocked<Partial<Repository<BoardVersion>>>;
  let boardRepo: jest.Mocked<Partial<Repository<Board>>>;

  const mockBoard: Partial<Board> = {
    id: 'board-uuid',
    title: 'Test Board',
    version: 3,
    content: { elements: [] },
    createdById: 'user-1',
    collaborators: [{ userId: 'user-1', role: 'owner' }] as any,
  };

  const mockVersion: Partial<BoardVersion> = {
    id: 'version-uuid',
    boardId: 'board-uuid',
    version: 2,
    snapshot: { elements: [{ id: 'el-1' }] },
    summary: 'Version 2',
    createdById: 'user-1',
    createdAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    versionRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      findAndCount: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
      delete: jest.fn(),
      query: jest.fn(),
    };

    boardRepo = {
      findOne: jest.fn().mockResolvedValue(mockBoard),
      save: jest.fn().mockResolvedValue(mockBoard),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VersionsService,
        { provide: getRepositoryToken(BoardVersion), useValue: versionRepo },
        { provide: getRepositoryToken(Board), useValue: boardRepo },
      ],
    }).compile();

    service = module.get<VersionsService>(VersionsService);
  });

  describe('create', () => {
    it('should create a version snapshot', async () => {
      const result = await service.create({
        boardId: 'board-uuid',
        snapshot: { elements: [] },
        summary: 'Test version',
        createdBy: 'user-1',
      });

      expect(result).toBeDefined();
      expect(versionRepo.save).toHaveBeenCalled();
      expect(boardRepo.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existent board', async () => {
      boardRepo.findOne!.mockResolvedValue(null);

      await expect(
        service.create({
          boardId: 'nonexistent',
          snapshot: {},
          createdBy: 'user-1',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('restore', () => {
    it('should restore a version', async () => {
      versionRepo.findOne!.mockResolvedValue(mockVersion as BoardVersion);

      const result = await service.restore('version-uuid', 'user-1');

      expect(result).toBeDefined();
      expect(boardRepo.save).toHaveBeenCalled();
    });

    it('should throw ForbiddenException for non-editor', async () => {
      versionRepo.findOne!.mockResolvedValue(mockVersion as BoardVersion);
      boardRepo.findOne!.mockResolvedValue({
        ...mockBoard,
        collaborators: [],
      } as Board);

      await expect(
        service.restore('version-uuid', 'user-2'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('compare', () => {
    it('should compare two versions', async () => {
      const v1 = { ...mockVersion, snapshot: { elements: [{ id: 'el-1' }, { id: 'el-2' }] } };
      const v2 = { ...mockVersion, id: 'v-2', snapshot: { elements: [{ id: 'el-1' }, { id: 'el-3' }] } };

      versionRepo.findOne!.mockResolvedValueOnce(v1 as BoardVersion);
      versionRepo.findOne!.mockResolvedValueOnce(v2 as BoardVersion);

      const result = await service.compare('version-uuid', 'v-2');

      expect(result.added).toHaveLength(1);
      expect(result.removed).toHaveLength(1);
      expect(result.modified).toHaveLength(0);
    });
  });

  describe('autoSave', () => {
    it('should create an auto-save version', async () => {
      versionRepo.query!.mockResolvedValue([]); // No recent auto-save

      const result = await service.autoSave('board-uuid', 'user-1', { elements: [] });

      expect(result).toBeDefined();
      expect(versionRepo.save).toHaveBeenCalled();
    });

    it('should update recent auto-save instead of creating new', async () => {
      versionRepo.query!.mockResolvedValue([{ id: 'recent-auto-save' }]);

      const result = await service.autoSave('board-uuid', 'user-1', { elements: [] });

      expect(result).toBeDefined();
    });
  });
});
