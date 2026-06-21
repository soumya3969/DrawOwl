import {
  WebSocketGateway, WebSocketServer, SubscribeMessage,
  OnGatewayConnection, OnGatewayDisconnect, MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Board } from '../boards/entities/board.entity';
import { Collaborator } from '../boards/entities/collaborator.entity';
import {
  ServerToClientEvents, ClientToClientEvents,
  UserPresence, AwarenessState,
} from '@drawflow/shared';

// Extend Socket.IO types
type DrawFlowServer = Server<ClientToClientEvents, ServerToClientEvents>;
type DrawFlowSocket = Socket<ClientToClientEvents, ServerToClientEvents>;

interface BoardRoom {
  boardId: string;
  users: Map<string, UserPresence>;
}

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true,
  },
  namespace: 'collaboration',
  pingInterval: 25000,
  pingTimeout: 60000,
})
export class CollaborationGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: DrawFlowServer;

  private readonly logger = new Logger(CollaborationGateway.name);
  private readonly boardRooms = new Map<string, BoardRoom>();
  private readonly userColors = [
    '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6',
    '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#f43f5e',
  ];

  constructor(
    @InjectRepository(Board)
    private readonly boardRepo: Repository<Board>,
    @InjectRepository(Collaborator)
    private readonly collaboratorRepo: Repository<Collaborator>,
  ) {}

  async handleConnection(client: DrawFlowSocket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  async handleDisconnect(client: DrawFlowSocket) {
    this.logger.log(`Client disconnected: ${client.id}`);

    // Remove user from all rooms
    for (const [boardId, room] of this.boardRooms.entries()) {
      for (const [userId, presence] of room.users.entries()) {
        if (presence) {
          room.users.delete(userId);
          client.to(boardId).emit('board:left', { userId });
          break;
        }
      }
      if (room.users.size === 0) {
        this.boardRooms.delete(boardId);
      }
    }
  }

  @SubscribeMessage('board:join')
  async handleJoin(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; token: string },
  ) {
    const { boardId } = data;

    try {
      // Verify board access
      const board = await this.boardRepo.findOne({ where: { id: boardId } });
      if (!board) {
        client.emit('error', { message: 'Board not found', code: 'BOARD_NOT_FOUND' });
        return;
      }

      // Join the room
      await client.join(boardId);

      // Get or create room
      let room = this.boardRooms.get(boardId);
      if (!room) {
        room = { boardId, users: new Map() };
        this.boardRooms.set(boardId, room);
      }

      // Create user presence
      const colorIndex = room.users.size % this.userColors.length;
      const presence: UserPresence = {
        userId: client.id,
        name: `User ${room.users.size + 1}`,
        avatarUrl: null,
        color: this.userColors[colorIndex],
        cursor: null,
        selectedElementIds: [],
        currentTool: 'select',
        isActive: true,
        lastSeenAt: new Date().toISOString(),
        viewport: null,
      };

      room.users.set(client.id, presence);

      // Send current users to the new client
      const users = Array.from(room.users.values());
      client.emit('board:joined', { boardId, users });

      // Notify others
      client.to(boardId).emit('user:presence', presence);

      this.logger.log(`User joined board ${boardId}, total users: ${room.users.size}`);
    } catch (error) {
      this.logger.error(`Error joining board: ${error}`);
      client.emit('error', { message: 'Failed to join board', code: 'JOIN_ERROR' });
    }
  }

  @SubscribeMessage('board:leave')
  async handleLeave(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string },
  ) {
    const { boardId } = data;
    await client.leave(boardId);

    const room = this.boardRooms.get(boardId);
    if (room) {
      room.users.delete(client.id);
      if (room.users.size === 0) {
        this.boardRooms.delete(boardId);
      }
    }

    client.to(boardId).emit('board:left', { userId: client.id });
  }

  @SubscribeMessage('cursor:move')
  async handleCursorMove(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; cursor: { x: number; y: number; canvasX: number; canvasY: number } },
  ) {
    const { boardId, cursor } = data;
    const room = this.boardRooms.get(boardId);
    if (room) {
      const presence = room.users.get(client.id);
      if (presence) {
        presence.cursor = cursor;
        presence.lastSeenAt = new Date().toISOString();
      }
    }
    client.to(boardId).emit('cursor:moved', { userId: client.id, cursor });
  }

  @SubscribeMessage('selection:change')
  async handleSelectionChange(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; elementIds: string[] },
  ) {
    const { boardId, elementIds } = data;
    const room = this.boardRooms.get(boardId);
    if (room) {
      const presence = room.users.get(client.id);
      if (presence) {
        presence.selectedElementIds = elementIds;
      }
    }
    client.to(boardId).emit('selection:changed', { userId: client.id, elementIds });
  }

  @SubscribeMessage('element:create')
  async handleElementCreate(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; element: unknown },
  ) {
    const { boardId, element } = data;
    client.to(boardId).emit('element:created', { element, createdBy: client.id });
  }

  @SubscribeMessage('element:update')
  async handleElementUpdate(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; element: unknown },
  ) {
    const { boardId, element } = data;
    client.to(boardId).emit('element:updated', { element, updatedBy: client.id });
  }

  @SubscribeMessage('element:delete')
  async handleElementDelete(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; elementId: string },
  ) {
    const { boardId, elementId } = data;
    client.to(boardId).emit('element:deleted', { elementId, deletedBy: client.id });
  }

  @SubscribeMessage('element:move')
  async handleElementMove(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; elementIds: string[]; delta: { x: number; y: number } },
  ) {
    const { boardId, elementIds, delta } = data;
    client.to(boardId).emit('element:moved', { elementIds, delta, movedBy: client.id });
  }

  @SubscribeMessage('awareness:update')
  async handleAwarenessUpdate(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; state: Partial<AwarenessState> },
  ) {
    const { boardId, state } = data;
    const room = this.boardRooms.get(boardId);
    if (room) {
      const presence = room.users.get(client.id);
      if (presence) {
        if (state.currentTool) presence.currentTool = state.currentTool;
        if (state.selectedElementIds) presence.selectedElementIds = state.selectedElementIds;
        if (state.cursor) presence.cursor = state.cursor;
      }
    }
  }

  getBoardUsers(boardId: string): UserPresence[] {
    const room = this.boardRooms.get(boardId);
    if (!room) return [];
    return Array.from(room.users.values());
  }
}
