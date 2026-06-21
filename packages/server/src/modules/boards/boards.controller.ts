import {
  Controller, Get, Post, Patch, Delete, Body, Param,
  Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BoardsService } from './boards.service';
import { CreateBoardDto } from './dto/create-board.dto';
import { UpdateBoardDto } from './dto/update-board.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Boards')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('boards')
export class BoardsController {
  constructor(private readonly boardsService: BoardsService) {}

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
  async findAll(
    @CurrentUser('id') userId: string,
    @Query('workspaceId') workspaceId: string,
  ) {
    return this.boardsService.findAllByUser(userId, workspaceId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get board by ID' })
  async findOne(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
  ) {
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
  async delete(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.boardsService.delete(boardId, userId);
  }

  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Duplicate a board' })
  async duplicate(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
    @Body('workspaceId') workspaceId: string,
  ) {
    return this.boardsService.duplicate(boardId, userId, workspaceId);
  }

  @Get(':id/versions')
  @ApiOperation({ summary: 'Get board version history' })
  async getVersions(
    @Param('id') boardId: string,
    @CurrentUser('id') userId: string,
  ) {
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
}
