// ============================================================
// DrawFlow Collaboration Gateway (Phase 2)
// Socket.IO gateway with Yjs CRDT sync, awareness, and presence
// Supports 100+ concurrent users per board
// ============================================================

import {
  WebSocketGateway, WebSocketServer, SubscribeMessage,
  OnGatewayConnection, OnGatewayDisconnect, MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Board } from '../boards/entities/board.entity';
import { Collaborator } from '../boards/entities/collaborator.entity';
import {
  ServerToClientEvents, ClientToClientEvents,
  UserPresence, AwarenessState,
} from '@drawflow/shared';

// Typed Socket.IO
type DrawFlowServer = Server<ClientToClientEvents, ServerToClientEvents>;
type DrawFlowSocket = Socket<ClientToClientEvents, ServerToClientEvents>;

// Per-board room state
interface BoardRoom {
  boardId: string;
  users: Map<string, UserPresence>;
  // Store the latest Yjs document state for late joiners
  yjsState: Uint8Array | null;
  yjsStateVersion: number;
  // Awareness states keyed by socket id
  awarenessStates: Map<string, AwarenessState>;
  // Activity tracking
  lastActivity: number;
}

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true,
  },
  namespace: '/',
  pingInterval: 25000,
  pingTimeout: 60000,
  maxHttpBufferSize: 1e6, // 1MB for Yjs sync messages
})
export class CollaborationGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: DrawFlowServer;

  private readonly logger = new Logger(CollaborationGateway.name);
  private readonly boardRooms = new Map<string, BoardRoom>();
  private readonly userColors = [
    '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6',
    '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#f43f5e',
    '#14b8a6', '#84cc16', '#06b6d4', '#8b5cf6', '#f59e0b',
  ];

  // Cleanup interval for stale rooms
  private cleanupInterval: ReturnType<typeof setInterval>;

  constructor(
    @InjectRepository(Board)
    private readonly boardRepo: Repository<Board>,
    @InjectRepository(Collaborator)
    private readonly collaboratorRepo: Repository<Collaborator>,
  ) {
    // Clean up stale rooms every 5 minutes
    this.cleanupInterval = setInterval(() => this.cleanupStaleRooms(), 5 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }

  // ========================================
  // Connection Lifecycle
  // ========================================

  async handleConnection(client: DrawFlowSocket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  async handleDisconnect(client: DrawFlowSocket) {
    this.logger.log(`Client disconnected: ${client.id}`);

    // Remove user from all rooms they were in
    for (const [boardId, room] of this.boardRooms.entries()) {
      if (room.users.has(client.id)) {
        room.users.delete(client.id);
        room.awarenessStates.delete(client.id);

        // Notify others
        client.to(boardId).emit('board:left', { userId: client.id });

        // Clean up empty rooms
        if (room.users.size === 0) {
          this.boardRooms.delete(boardId);
          this.logger.log(`Room ${boardId} cleaned up (empty)`);
        }
      }
    }
  }

  // ========================================
  // Board Room Management
  // ========================================

  @SubscribeMessage('board:join')
  async handleJoin(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; token: string },
  ) {
    const { boardId } = data;

    try {
      // Verify board exists
      const board = await this.boardRepo.findOne({ where: { id: boardId } });
      if (!board) {
        client.emit('error', { message: 'Board not found', code: 'BOARD_NOT_FOUND' });
        return;
      }

      // Join the Socket.IO room
      await client.join(boardId);

      // Get or create board room
      let room = this.boardRooms.get(boardId);
      if (!room) {
        room = {
          boardId,
          users: new Map(),
          yjsState: null,
          yjsStateVersion: 0,
          awarenessStates: new Map(),
          lastActivity: Date.now(),
        };
        this.boardRooms.set(boardId, room);
      }

      room.lastActivity = Date.now();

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

      // Initialize awareness state
      room.awarenessStates.set(client.id, {
        user: {
          id: client.id,
          name: presence.name,
          avatarUrl: null,
          color: presence.color,
        },
        cursor: null,
        selectedElementIds: [],
        currentTool: 'select',
        lastActive: Date.now(),
      });

      // Send current room state to the new client
      const users = Array.from(room.users.values());
      client.emit('board:joined', { boardId, users });

      // Send existing Yjs state if available (for late joiners)
      if (room.yjsState) {
        client.emit('yjs:full-sync', {
          boardId,
          update: Array.from(room.yjsState),
          version: room.yjsStateVersion,
        });
      }

      // Notify others about the new user
      client.to(boardId).emit('user:presence', presence);

      // Broadcast awareness update
      this.broadcastAwareness(boardId, room);

      this.logger.log(`User ${client.id} joined board ${boardId}, total users: ${room.users.size}`);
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
      room.awarenessStates.delete(client.id);
      room.lastActivity = Date.now();

      if (room.users.size === 0) {
        this.boardRooms.delete(boardId);
      }
    }

    client.to(boardId).emit('board:left', { userId: client.id });
    this.broadcastAwareness(boardId, room);
  }

  // ========================================
  // Yjs Sync Protocol
  // Implements the standard Yjs sync protocol over Socket.IO
  // ========================================

  @SubscribeMessage('yjs:sync-step-1')
  handleSyncStep1(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; stateVector: number[] },
  ) {
    const { boardId, stateVector } = data;
    const room = this.boardRooms.get(boardId);
    if (!room) return;

    // If we have stored state, send sync-step-2 back
    if (room.yjsState) {
      client.emit('yjs:sync-step-2', {
        boardId,
        update: Array.from(room.yjsState),
      });
    }
  }

  @SubscribeMessage('yjs:sync-step-2')
  handleSyncStep2(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; update: number[] },
  ) {
    const { boardId, update } = data;
    const room = this.boardRooms.get(boardId);
    if (!room) return;

    // Store the state
    room.yjsState = new Uint8Array(update);
    room.yjsStateVersion++;
    room.lastActivity = Date.now();

    // Broadcast to other clients in the room
    client.to(boardId).emit('yjs:update', {
      boardId,
      update,
      userId: client.id,
    });
  }

  @SubscribeMessage('yjs:update')
  handleYjsUpdate(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; update: number[] },
  ) {
    const { boardId, update } = data;
    const room = this.boardRooms.get(boardId);
    if (!room) return;

    // Store the latest update as the room's state
    room.yjsState = new Uint8Array(update);
    room.yjsStateVersion++;
    room.lastActivity = Date.now();

    // Broadcast to all other clients in the room
    client.to(boardId).emit('yjs:update', {
      boardId,
      update,
      userId: client.id,
    });
  }

  @SubscribeMessage('yjs:full-sync')
  handleFullSync(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; update: number[]; version: number },
  ) {
    const { boardId, update, version } = data;
    const room = this.boardRooms.get(boardId);
    if (!room) return;

    room.yjsState = new Uint8Array(update);
    room.yjsStateVersion = version;
    room.lastActivity = Date.now();
  }

  // ========================================
  // Awareness (cursors, selections, presence)
  // ========================================

  @SubscribeMessage('cursor:move')
  async handleCursorMove(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; cursor: { x: number; y: number; canvasX: number; canvasY: number } },
  ) {
    const { boardId, cursor } = data;
    const room = this.boardRooms.get(boardId);
    if (!room) return;

    const presence = room.users.get(client.id);
    if (presence) {
      presence.cursor = cursor;
      presence.lastSeenAt = new Date().toISOString();
    }

    const awareness = room.awarenessStates.get(client.id);
    if (awareness) {
      awareness.cursor = cursor;
      awareness.lastActive = Date.now();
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
    if (!room) return;

    const presence = room.users.get(client.id);
    if (presence) {
      presence.selectedElementIds = elementIds;
    }

    const awareness = room.awarenessStates.get(client.id);
    if (awareness) {
      awareness.selectedElementIds = elementIds;
      awareness.lastActive = Date.now();
    }

    client.to(boardId).emit('selection:changed', { userId: client.id, elementIds });
  }

  @SubscribeMessage('awareness:update')
  async handleAwarenessUpdate(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; state: Partial<AwarenessState> },
  ) {
    const { boardId, state } = data;
    const room = this.boardRooms.get(boardId);
    if (!room) return;

    const existing = room.awarenessStates.get(client.id);
    if (existing) {
      Object.assign(existing, state, { lastActive: Date.now() });
    }

    // Update presence
    const presence = room.users.get(client.id);
    if (presence) {
      if (state.cursor) presence.cursor = state.cursor;
      if (state.selectedElementIds) presence.selectedElementIds = state.selectedElementIds;
      if (state.currentTool) presence.currentTool = state.currentTool;
      presence.lastSeenAt = new Date().toISOString();
    }

    // Broadcast awareness to room (excluding sender)
    this.broadcastAwareness(boardId, room, client.id);
  }

  // ========================================
  // Element Events (fallback for non-Yjs clients)
  // ========================================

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

  // ========================================
  // Board content persistence
  // ========================================

  @SubscribeMessage('board:save')
  async handleBoardSave(
    @ConnectedSocket() client: DrawFlowSocket,
    @MessageBody() data: { boardId: string; content: any },
  ) {
    const { boardId, content } = data;

    try {
      const board = await this.boardRepo.findOne({ where: { id: boardId } });
      if (!board) {
        client.emit('error', { message: 'Board not found', code: 'BOARD_NOT_FOUND' });
        return;
      }

      board.content = content;
      board.version += 1;
      board.lastEditedAt = new Date().toISOString();
      board.lastEditedById = client.id;
      await this.boardRepo.save(board);

      // Notify others that board was saved
      client.to(boardId).emit('board:saved', {
        boardId,
        version: board.version,
        savedBy: client.id,
      });
    } catch (error) {
      this.logger.error(`Error saving board: ${error}`);
      client.emit('error', { message: 'Failed to save board', code: 'SAVE_ERROR' });
    }
  }

  // ========================================
  // Helper Methods
  // ========================================

  private broadcastAwareness(boardId: string, room: BoardRoom | undefined, excludeUserId?: string) {
    if (!room) return;

    const states: Record<string, AwarenessState> = {};
    room.awarenessStates.forEach((state, userId) => {
      if (userId !== excludeUserId) {
        states[userId] = state;
      }
    });

    if (excludeUserId) {
      this.server.to(boardId).except(excludeUserId).emit('awareness:update', {
        boardId,
        states,
      });
    } else {
      this.server.to(boardId).emit('awareness:update', {
        boardId,
        states,
      });
    }
  }

  private cleanupStaleRooms() {
    const now = Date.now();
    const staleThreshold = 30 * 60 * 1000; // 30 minutes

    for (const [boardId, room] of this.boardRooms.entries()) {
      if (room.users.size === 0 && (now - room.lastActivity) > staleThreshold) {
        this.boardRooms.delete(boardId);
        this.logger.log(`Cleaned up stale room: ${boardId}`);
      }
    }
  }

  // Public API for other modules

  getBoardUsers(boardId: string): UserPresence[] {
    const room = this.boardRooms.get(boardId);
    if (!room) return [];
    return Array.from(room.users.values());
  }

  getBoardUserCount(boardId: string): number {
    const room = this.boardRooms.get(boardId);
    return room ? room.users.size : 0;
  }

  isUserInBoard(boardId: string, userId: string): boolean {
    const room = this.boardRooms.get(boardId);
    return room ? room.users.has(userId) : false;
  }

  broadcastToBoard(boardId: string, event: string, data: any) {
    this.server.to(boardId).emit(event, data);
  }
}
