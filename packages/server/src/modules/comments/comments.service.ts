// ============================================================
// DrawFlow Comments Service
// Thread comments, reactions, resolve/unresolve
// ============================================================

import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Comment } from './entities/comment.entity';
import { Board } from '../boards/entities/board.entity';

export interface CreateCommentDto {
  boardId: string;
  parentId?: string | null;
  elementId?: string | null;
  content: string;
  position?: { x: number; y: number } | null;
}

export interface UpdateCommentDto {
  content: string;
}

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentRepo: Repository<Comment>,
    @InjectRepository(Board)
    private readonly boardRepo: Repository<Board>,
  ) {}

  // ========================================
  // Comment CRUD
  // ========================================

  async create(userId: string, dto: CreateCommentDto): Promise<Comment> {
    await this.verifyBoardAccess(dto.boardId, userId);

    // If replying, verify parent exists
    if (dto.parentId) {
      const parent = await this.commentRepo.findOne({
        where: { id: dto.parentId, boardId: dto.boardId },
      });
      if (!parent) {
        throw new NotFoundException('Parent comment not found');
      }
    }

    const comment = this.commentRepo.create({
      id: uuidv4(),
      boardId: dto.boardId,
      parentId: dto.parentId || null,
      elementId: dto.elementId || null,
      content: dto.content,
      position: dto.position || null,
      isResolved: false,
      createdById: userId,
    });

    return this.commentRepo.save(comment);
  }

  async findAllByBoard(boardId: string, userId: string): Promise<Comment[]> {
    await this.verifyBoardAccess(boardId, userId);

    const comments = await this.commentRepo.find({
      where: { boardId },
      order: { createdAt: 'ASC' },
    });

    return this.buildCommentTree(comments);
  }

  async findAllByElement(elementId: string, boardId: string, userId: string): Promise<Comment[]> {
    await this.verifyBoardAccess(boardId, userId);

    return this.commentRepo.find({
      where: { elementId, boardId },
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(commentId: string, userId: string): Promise<Comment> {
    const comment = await this.commentRepo.findOne({
      where: { id: commentId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    await this.verifyBoardAccess(comment.boardId, userId);
    return comment;
  }

  async update(commentId: string, userId: string, dto: UpdateCommentDto): Promise<Comment> {
    const comment = await this.commentRepo.findOne({ where: { id: commentId } });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    if (comment.createdById !== userId) {
      throw new ForbiddenException('Only the comment author can edit');
    }

    comment.content = dto.content;
    return this.commentRepo.save(comment);
  }

  async delete(commentId: string, userId: string): Promise<void> {
    const comment = await this.commentRepo.findOne({ where: { id: commentId } });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    // Allow deletion by comment author or board owner
    const board = await this.boardRepo.findOne({ where: { id: comment.boardId } });
    if (comment.createdById !== userId && board?.createdById !== userId) {
      throw new ForbiddenException('Only the comment author or board owner can delete');
    }

    // Delete all replies recursively
    await this.deleteReplies(commentId);
    await this.commentRepo.remove(comment);
  }

  // ========================================
  // Resolve / Unresolve
  // ========================================

  async resolve(commentId: string, userId: string): Promise<Comment> {
    const comment = await this.findOne(commentId, userId);

    comment.isResolved = true;
    comment.resolvedById = userId;
    comment.resolvedAt = new Date().toISOString();

    return this.commentRepo.save(comment);
  }

  async unresolve(commentId: string, userId: string): Promise<Comment> {
    const comment = await this.findOne(commentId, userId);

    comment.isResolved = false;
    comment.resolvedById = null;
    comment.resolvedAt = null;

    return this.commentRepo.save(comment);
  }

  // ========================================
  // Reactions
  // ========================================

  async addReaction(commentId: string, userId: string, emoji: string): Promise<void> {
    await this.findOne(commentId, userId);

    // Check if reaction already exists
    const existing = await this.commentRepo.query(
      `SELECT id FROM comment_reactions WHERE comment_id = $1 AND user_id = $2 AND emoji = $3`,
      [commentId, userId, emoji],
    );

    if (existing.length > 0) {
      return; // Already reacted
    }

    await this.commentRepo.query(
      `INSERT INTO comment_reactions (id, comment_id, user_id, emoji, created_at) VALUES ($1, $2, $3, $4, NOW())`,
      [uuidv4(), commentId, userId, emoji],
    );
  }

  async removeReaction(commentId: string, userId: string, emoji: string): Promise<void> {
    await this.findOne(commentId, userId);

    await this.commentRepo.query(
      `DELETE FROM comment_reactions WHERE comment_id = $1 AND user_id = $2 AND emoji = $3`,
      [commentId, userId, emoji],
    );
  }

  async getReactions(commentId: string): Promise<Array<{ emoji: string; count: number; users: string[] }>> {
    const reactions = await this.commentRepo.query(
      `SELECT emoji, COUNT(*) as count, ARRAY_AGG(user_id) as users
       FROM comment_reactions
       WHERE comment_id = $1
       GROUP BY emoji
       ORDER BY count DESC`,
      [commentId],
    );

    return reactions.map((r: any) => ({
      emoji: r.emoji,
      count: parseInt(r.count),
      users: r.users,
    }));
  }

  // ========================================
  // Board comment stats
  // ========================================

  async getBoardCommentStats(boardId: string, userId: string): Promise<{
    total: number;
    resolved: number;
    unresolved: number;
  }> {
    await this.verifyBoardAccess(boardId, userId);

    const total = await this.commentRepo.count({ where: { boardId } });
    const resolved = await this.commentRepo.count({ where: { boardId, isResolved: true } });

    return {
      total,
      resolved,
      unresolved: total - resolved,
    };
  }

  // ========================================
  // Helpers
  // ========================================

  private async verifyBoardAccess(boardId: string, userId: string): Promise<void> {
    const board = await this.boardRepo.findOne({
      where: { id: boardId },
      relations: ['collaborators'],
    });

    if (!board) {
      throw new NotFoundException('Board not found');
    }

    const hasAccess = board.createdById === userId ||
      board.collaborators?.some((c) => c.userId === userId) ||
      board.visibility === 'public';

    if (!hasAccess) {
      throw new ForbiddenException('Access denied');
    }
  }

  private buildCommentTree(comments: Comment[]): Comment[] {
    const map = new Map<string, Comment[]>();
    const roots: Comment[] = [];

    for (const comment of comments) {
      if (!comment.parentId) {
        roots.push({ ...comment, replies: [] } as any);
      } else {
        const siblings = map.get(comment.parentId) || [];
        siblings.push(comment);
        map.set(comment.parentId, siblings);
      }
    }

    // Attach replies to parents
    const attachReplies = (comments: Comment[]) => {
      for (const comment of comments) {
        const replies = map.get(comment.id) || [];
        (comment as any).replies = replies;
        attachReplies(replies);
      }
    };

    attachReplies(roots);
    return roots;
  }

  private async deleteReplies(parentId: string): Promise<void> {
    const replies = await this.commentRepo.find({ where: { parentId } });
    for (const reply of replies) {
      await this.deleteReplies(reply.id);
      await this.commentRepo.remove(reply);
    }
  }
}
