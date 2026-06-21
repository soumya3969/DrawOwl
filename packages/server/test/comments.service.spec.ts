import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { CommentsService } from '../src/modules/comments/comments.service';
import { Comment } from '../src/modules/comments/entities/comment.entity';
import { Board } from '../src/modules/boards/entities/board.entity';

describe('CommentsService', () => {
  let service: CommentsService;
  let commentRepo: jest.Mocked<Partial<Repository<Comment>>>;
  let boardRepo: jest.Mocked<Partial<Repository<Board>>>;

  const mockBoard: Partial<Board> = {
    id: 'board-uuid',
    title: 'Test Board',
    visibility: 'private',
    createdById: 'user-1',
    collaborators: [{ userId: 'user-1', role: 'owner' }] as any,
  };

  const mockComment: Partial<Comment> = {
    id: 'comment-uuid',
    boardId: 'board-uuid',
    parentId: null,
    content: 'Test comment',
    isResolved: false,
    resolvedById: null,
    resolvedAt: null,
    createdById: 'user-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  beforeEach(async () => {
    commentRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
      count: jest.fn(),
      query: jest.fn(),
    };

    boardRepo = {
      findOne: jest.fn().mockResolvedValue(mockBoard),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommentsService,
        { provide: getRepositoryToken(Comment), useValue: commentRepo },
        { provide: getRepositoryToken(Board), useValue: boardRepo },
      ],
    }).compile();

    service = module.get<CommentsService>(CommentsService);
  });

  describe('create', () => {
    it('should create a comment', async () => {
      const result = await service.create('user-1', {
        boardId: 'board-uuid',
        content: 'New comment',
      });

      expect(result).toBeDefined();
      expect(commentRepo.save).toHaveBeenCalled();
    });

    it('should create a reply to a parent comment', async () => {
      commentRepo.findOne!.mockResolvedValue(mockComment as Comment);

      const result = await service.create('user-1', {
        boardId: 'board-uuid',
        parentId: 'comment-uuid',
        content: 'Reply',
      });

      expect(result).toBeDefined();
      expect(result.parentId).toBe('comment-uuid');
    });

    it('should throw NotFoundException for invalid parent', async () => {
      commentRepo.findOne!.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          boardId: 'board-uuid',
          parentId: 'nonexistent',
          content: 'Reply',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update own comment', async () => {
      commentRepo.findOne!.mockResolvedValue(mockComment as Comment);

      const result = await service.update('comment-uuid', 'user-1', {
        content: 'Updated',
      });

      expect(result.content).toBe('Updated');
    });

    it('should throw ForbiddenException for updating others comments', async () => {
      commentRepo.findOne!.mockResolvedValue({
        ...mockComment,
        createdById: 'user-2',
      } as Comment);

      await expect(
        service.update('comment-uuid', 'user-1', { content: 'Hacked' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('resolve', () => {
    it('should resolve a comment', async () => {
      commentRepo.findOne!.mockResolvedValue(mockComment as Comment);

      const result = await service.resolve('comment-uuid', 'user-1');

      expect(result.isResolved).toBe(true);
      expect(result.resolvedById).toBe('user-1');
    });

    it('should unresolve a comment', async () => {
      commentRepo.findOne!.mockResolvedValue({
        ...mockComment,
        isResolved: true,
      } as Comment);

      const result = await service.unresolve('comment-uuid', 'user-1');

      expect(result.isResolved).toBe(false);
      expect(result.resolvedById).toBeNull();
    });
  });

  describe('getBoardCommentStats', () => {
    it('should return comment statistics', async () => {
      commentRepo.count!.mockResolvedValueOnce(10).mockResolvedValueOnce(3);

      const stats = await service.getBoardCommentStats('board-uuid', 'user-1');

      expect(stats.total).toBe(10);
      expect(stats.resolved).toBe(3);
      expect(stats.unresolved).toBe(7);
    });
  });
});
