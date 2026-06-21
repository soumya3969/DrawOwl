// ============================================================
// DrawFlow Comments Controller
// REST API for thread comments, reactions, resolve
// ============================================================

import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { CommentsService } from './comments.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Comments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  // ---- Comment CRUD ----

  @Post()
  @ApiOperation({ summary: 'Create a comment' })
  async create(@CurrentUser('id') userId: string, @Body() dto: any) {
    return this.commentsService.create(userId, dto);
  }

  @Get('board/:boardId')
  @ApiOperation({ summary: 'Get all comments for a board (threaded)' })
  async getByBoard(@Param('boardId') boardId: string, @CurrentUser('id') userId: string) {
    return this.commentsService.findAllByBoard(boardId, userId);
  }

  @Get('element/:elementId')
  @ApiOperation({ summary: 'Get comments for a specific element' })
  async getByElement(
    @Param('elementId') elementId: string,
    @Query('boardId') boardId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.commentsService.findAllByElement(elementId, boardId, userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a comment by ID' })
  async findOne(@Param('id') commentId: string, @CurrentUser('id') userId: string) {
    return this.commentsService.findOne(commentId, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a comment' })
  async update(
    @Param('id') commentId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: any,
  ) {
    return this.commentsService.update(commentId, userId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a comment and its replies' })
  async delete(@Param('id') commentId: string, @CurrentUser('id') userId: string) {
    return this.commentsService.delete(commentId, userId);
  }

  // ---- Resolve / Unresolve ----

  @Post(':id/resolve')
  @ApiOperation({ summary: 'Resolve a comment' })
  async resolve(@Param('id') commentId: string, @CurrentUser('id') userId: string) {
    return this.commentsService.resolve(commentId, userId);
  }

  @Post(':id/unresolve')
  @ApiOperation({ summary: 'Unresolve a comment' })
  async unresolve(@Param('id') commentId: string, @CurrentUser('id') userId: string) {
    return this.commentsService.unresolve(commentId, userId);
  }

  // ---- Reactions ----

  @Post(':id/reactions')
  @ApiOperation({ summary: 'Add a reaction to a comment' })
  async addReaction(
    @Param('id') commentId: string,
    @CurrentUser('id') userId: string,
    @Body('emoji') emoji: string,
  ) {
    return this.commentsService.addReaction(commentId, userId, emoji);
  }

  @Delete(':id/reactions/:emoji')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a reaction from a comment' })
  async removeReaction(
    @Param('id') commentId: string,
    @Param('emoji') emoji: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.commentsService.removeReaction(commentId, userId, emoji);
  }

  @Get(':id/reactions')
  @ApiOperation({ summary: 'Get reactions for a comment' })
  async getReactions(@Param('id') commentId: string) {
    return this.commentsService.getReactions(commentId);
  }

  // ---- Stats ----

  @Get('board/:boardId/stats')
  @ApiOperation({ summary: 'Get comment statistics for a board' })
  async getStats(@Param('boardId') boardId: string, @CurrentUser('id') userId: string) {
    return this.commentsService.getBoardCommentStats(boardId, userId);
  }
}
