import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, HttpCode, HttpStatus, NotFoundException, ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BoardsService } from './boards.service';
import { Collaborator } from './entities/collaborator.entity';
import { CreateBoardDto } from './dto/create-board.dto';
import { UpdateBoardDto } from './dto/update-board.dto';
import { UpdateVisibilityDto } from './dto/update-visibility.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Boards')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('boards')
export class BoardsController {
  constructor(
    private readonly boardsService: BoardsService,
    @InjectRepository(Collaborator)
    private readonly collaboratorRepo: Repository<Collaborator>,
  ) {}

  // ---- Board CRUD ----

  @Post()
  @ApiOperation({ summary: 'Create a new board' })
  async create(
    @CurrentUser('id') userId: string,
    @Body('workspaceId') workspaceId: string,
    @Body() dto: CreateBoardDto,
  ) {
    return this.boardsService.create(userId, workspaceId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List boards in a workspace' })
  @ApiQuery({ name: 'workspaceId', required: true })
  @ApiQuery({ name: 'folderId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'sortBy', required: false })
  @ApiQuery({ name: 'sortOrder', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async findAll(
    @CurrentUser('id') userId: string,
    @Query('workspaceId') workspaceId: string,
    @Query('folderId') folderId?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortOrder') sortOrder?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    if (search) {
      return this.boardsService.searchBoards(userId, workspaceId, search);
    }
    return this.boardsService.findAllByUser(userId, workspaceId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get board by ID' })
  async findOne(@Param('id') boardId: string, @CurrentUser('id') userId: string) {
    return this.boardsService.findOne(boardId, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a board' })
  async update(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateBoardDto,
  ) {
    return this.boardsService.update(boardId, userId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a board' })
  async delete(@Param('id') boardId: string, @CurrentUser('id') userId: string) {
    return this.boardsService.delete(boardId, userId);
  }

  // ---- Duplicate ----

  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Duplicate a board (shallow)' })
  async duplicate(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
    @Body('workspaceId') workspaceId: string,
  ) {
    return this.boardsService.duplicate(boardId, userId, workspaceId);
  }

  @Post(':id/duplicate-deep')
  @ApiOperation({ summary: 'Deep duplicate a board (with content)' })
  async duplicateDeep(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
    @Body('workspaceId') workspaceId: string,
    @Body('folderId') folderId?: string,
  ) {
    return this.boardsService.duplicateDeep(boardId, userId, workspaceId, folderId);
  }

  // ---- Archive ----

  @Post(':id/archive')
  @ApiOperation({ summary: 'Archive a board' })
  async archive(@Param('id') boardId: string, @CurrentUser('id') userId: string) {
    return this.boardsService.archive(boardId, userId);
  }

  @Post(':id/unarchive')
  @ApiOperation({ summary: 'Unarchive a board' })
  async unarchive(@Param('id') boardId: string, @CurrentUser('id') userId: string) {
    return this.boardsService.unarchive(boardId, userId);
  }

  @Get('archived/list')
  @ApiOperation({ summary: 'List archived boards' })
  async getArchived(
    @CurrentUser('id') userId: string,
    @Query('workspaceId') workspaceId: string,
  ) {
    return this.boardsService.getArchivedBoards(userId, workspaceId);
  }

  // ---- Sharing & Visibility ----

  @Patch(':id/visibility')
  @ApiOperation({ summary: 'Update board visibility' })
  async updateVisibility(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateVisibilityDto,
  ) {
    return this.boardsService.updateVisibility(boardId, userId, dto.visibility, dto.password);
  }

  @Get(':id/public')
  @ApiOperation({ summary: 'Get public board (no auth required)' })
  async getPublicBoard(@Param('id') boardId: string) {
    const board = await this.boardsService.getPublicBoard(boardId);
    if (!board) throw new NotFoundException('Board not found or not public');
    return board;
  }

  // ---- Collaborators ----

  @Get(':id/collaborators')
  @ApiOperation({ summary: 'List board collaborators' })
  async getCollaborators(@Param('id') boardId: string, @CurrentUser('id') userId: string) {
    const board = await this.boardsService.findOne(boardId, userId);
    return board.collaborators || [];
  }

  @Post(':id/collaborators')
  @ApiOperation({ summary: 'Add a collaborator to a board' })
  async addCollaborator(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
    @Body('userId') targetUserId: string,
    @Body('role') role: string,
  ) {
    return this.boardsService.addCollaborator(boardId, targetUserId, role, userId);
  }

  @Delete(':id/collaborators/:collaboratorId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a collaborator' })
  async removeCollaborator(
    @Param('id') boardId: string,
    @Param('collaboratorId') targetUserId: string,
    @CurrentUser('id') userId: string,
  ) {
    // Reuse the collaborator removal logic
    const board = await this.boardsService.findOne(boardId, userId);
    const canManage = board.createdById === userId;
    if (!canManage) throw new ForbiddenException('Only owners can manage collaborators');
    await this.collaboratorRepo.delete({ boardId, userId: targetUserId });
  }

  // ---- Versions ----

  @Get(':id/versions')
  @ApiOperation({ summary: 'Get board version history' })
  async getVersions(@Param('id') boardId: string, @CurrentUser('id') userId: string) {
    return this.boardsService.getVersions(boardId, userId);
  }

  @Post(':id/versions/:versionId/restore')
  @ApiOperation({ summary: 'Restore a board version' })
  async restoreVersion(
    @Param('id') boardId: string,
    @Param('versionId') versionId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.boardsService.restoreVersion(boardId, versionId, userId);
  }

  // ---- Thumbnail ----

  @Patch(':id/thumbnail')
  @ApiOperation({ summary: 'Update board thumbnail' })
  async updateThumbnail(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
    @Body('thumbnailUrl') thumbnailUrl: string,
  ) {
    return this.boardsService.updateThumbnail(boardId, userId, thumbnailUrl);
  }

  // ---- Search ----

  @Get('search')
  @ApiOperation({ summary: 'Search boards' })
  @ApiQuery({ name: 'workspaceId', required: true })
  @ApiQuery({ name: 'q', required: true })
  async search(
    @CurrentUser('id') userId: string,
    @Query('workspaceId') workspaceId: string,
    @Query('q') query: string,
  ) {
    return this.boardsService.searchBoards(userId, workspaceId, query);
  }
}
