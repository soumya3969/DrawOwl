import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CollaborationGateway } from '../src/modules/collaboration/collaboration.gateway';
import { Board } from '../src/modules/boards/entities/board.entity';
import { Collaborator } from '../src/modules/boards/entities/collaborator.entity';
import { INestApplication } from '@nestjs/core';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { Server } from 'socket.io';
import { createServer } from 'http';

describe('CollaborationGateway', () => {
  let gateway: CollaborationGateway;
  let boardRepo: jest.Mocked<Partial<Repository<Board>>>;
  let collaboratorRepo: jest.Mocked<Partial<Repository<Collaborator>>>;

  const mockBoard: Partial<Board> = {
    id: 'board-uuid',
    title: 'Test Board',
    content: { version: '1.0', elements: [], layers: [], settings: {} },
    settings: {},
    visibility: 'private',
    status: 'active',
    version: 1,
    createdById: 'user-uuid',
  };

  beforeEach(async () => {
    boardRepo = {
      findOne: jest.fn().mockResolvedValue(mockBoard),
    };

    collaboratorRepo = {
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CollaborationGateway,
        { provide: getRepositoryToken(Board), useValue: boardRepo },
        { provide: getRepositoryToken(Collaborator), useValue: collaboratorRepo },
      ],
    }).compile();

    gateway = module.get<CollaborationGateway>(CollaborationGateway);
  });

  describe('Board room management', () => {
    it('should track board users', () => {
      const users = gateway.getBoardUsers('nonexistent-board');
      expect(users).toEqual([]);
    });

    it('should return correct user count', () => {
      const count = gateway.getBoardUserCount('nonexistent-board');
      expect(count).toBe(0);
    });

    it('should check if user is in board', () => {
      const isInBoard = gateway.isUserInBoard('nonexistent-board', 'user-1');
      expect(isInBoard).toBe(false);
    });
  });

  describe('Yjs sync protocol', () => {
    it('should handle sync-step-1 for new room', () => {
      // When a room has no Yjs state, sync-step-1 should not crash
      const mockSocket = {
        id: 'socket-1',
        join: jest.fn().mockResolvedValue(undefined),
        emit: jest.fn(),
        to: jest.fn().mockReturnThis(),
      } as any;

      // This should not throw even with no room state
      gateway.handleSyncStep1(mockSocket, {
        boardId: 'new-board',
        stateVector: [],
      });

      // No emit expected since room doesn't exist yet
      expect(mockSocket.emit).not.toHaveBeenCalled();
    });

    it('should handle yjs:update', () => {
      const mockSocket = {
        id: 'socket-1',
        join: jest.fn().mockResolvedValue(undefined),
        emit: jest.fn(),
        to: jest.fn().mockReturnThis(),
      } as any;

      gateway.handleYjsUpdate(mockSocket, {
        boardId: 'test-board',
        update: [1, 2, 3, 4],
      });

      // Should broadcast to room
      expect(mockSocket.to).toHaveBeenCalledWith('test-board');
    });
  });

  describe('Awareness', () => {
    it('should handle cursor move for non-existent room', () => {
      const mockSocket = {
        id: 'socket-1',
        to: jest.fn().mockReturnThis(),
        emit: jest.fn(),
      } as any;

      // Should not throw
      gateway.handleCursorMove(mockSocket, {
        boardId: 'nonexistent',
        cursor: { x: 100, y: 200, canvasX: 50, canvasY: 100 },
      });
    });

    it('should handle selection change for non-existent room', () => {
      const mockSocket = {
        id: 'socket-1',
        to: jest.fn().mockReturnThis(),
        emit: jest.fn(),
      } as any;

      gateway.handleSelectionChange(mockSocket, {
        boardId: 'nonexistent',
        elementIds: ['el-1'],
      });
    });
  });

  describe('Board save', () => {
    it('should handle save for non-existent board', async () => {
      boardRepo.findOne!.mockResolvedValue(null);

      const mockSocket = {
        id: 'socket-1',
        emit: jest.fn(),
        to: jest.fn().mockReturnThis(),
      } as any;

      await gateway.handleBoardSave(mockSocket, {
        boardId: 'nonexistent',
        content: {},
      });

      expect(mockSocket.emit).toHaveBeenCalledWith('error', {
        message: 'Board not found',
        code: 'BOARD_NOT_FOUND',
      });
    });
  });
});
