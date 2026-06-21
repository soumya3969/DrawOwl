import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { CreateFolderDto } from './dto/create-folder.dto';
import { UpdateFolderDto } from './dto/update-folder.dto';
import { InviteMemberDto } from './dto/invite-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Workspaces')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  // ---- Workspace CRUD ----

  @Post()
  @ApiOperation({ summary: 'Create a new workspace' })
  async create(@CurrentUser('id') userId: string, @Body() dto: CreateWorkspaceDto) {
    return this.workspacesService.create(userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List user workspaces' })
  async findAll(@CurrentUser('id') userId: string) {
    return this.workspacesService.findAllByUser(userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get workspace by ID' })
  async findOne(@Param('id') workspaceId: string, @CurrentUser('id') userId: string) {
    return this.workspacesService.findOne(workspaceId, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update workspace' })
  async update(
    @Param('id') workspaceId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    return this.workspacesService.update(workspaceId, userId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete workspace' })
  async delete(@Param('id') workspaceId: string, @CurrentUser('id') userId: string) {
    return this.workspacesService.delete(workspaceId, userId);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get workspace statistics' })
  async getStats(@Param('id') workspaceId: string, @CurrentUser('id') userId: string) {
    return this.workspacesService.getWorkspaceStats(workspaceId, userId);
  }

  // ---- Member Management ----

  @Get(':id/members')
  @ApiOperation({ summary: 'List workspace members' })
  async getMembers(@Param('id') workspaceId: string, @CurrentUser('id') userId: string) {
    return this.workspacesService.getMembers(workspaceId, userId);
  }

  @Post(':id/members')
  @ApiOperation({ summary: 'Invite a member to workspace' })
  async inviteMember(
    @Param('id') workspaceId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: InviteMemberDto,
  ) {
    return this.workspacesService.inviteMember(workspaceId, userId, dto);
  }

  @Patch(':id/members/:memberId/role')
  @ApiOperation({ summary: 'Update member role' })
  async updateMemberRole(
    @Param('id') workspaceId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.workspacesService.updateMemberRole(workspaceId, userId, dto);
  }

  @Delete(':id/members/:memberId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a member from workspace' })
  async removeMember(
    @Param('id') workspaceId: string,
    @Param('memberId') targetUserId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.workspacesService.removeMember(workspaceId, userId, targetUserId);
  }

  @Post(':id/leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leave workspace' })
  async leaveWorkspace(@Param('id') workspaceId: string, @CurrentUser('id') userId: string) {
    return this.workspacesService.leaveWorkspace(workspaceId, userId);
  }

  // ---- Folder CRUD ----

  @Get(':id/folders')
  @ApiOperation({ summary: 'Get workspace folders' })
  async getFolders(@Param('id') workspaceId: string, @CurrentUser('id') userId: string) {
    return this.workspacesService.getFolders(workspaceId, userId);
  }

  @Get(':id/folders/tree')
  @ApiOperation({ summary: 'Get workspace folder tree' })
  async getFolderTree(@Param('id') workspaceId: string, @CurrentUser('id') userId: string) {
    return this.workspacesService.getFolderTree(workspaceId, userId);
  }

  @Post(':id/folders')
  @ApiOperation({ summary: 'Create a folder' })
  async createFolder(
    @Param('id') workspaceId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateFolderDto,
  ) {
    return this.workspacesService.createFolder(workspaceId, userId, dto);
  }

  @Patch(':id/folders/:folderId')
  @ApiOperation({ summary: 'Update a folder' })
  async updateFolder(
    @Param('id') workspaceId: string,
    @Param('folderId') folderId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateFolderDto,
  ) {
    return this.workspacesService.updateFolder(workspaceId, folderId, userId, dto);
  }

  @Delete(':id/folders/:folderId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a folder' })
  async deleteFolder(
    @Param('id') workspaceId: string,
    @Param('folderId') folderId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.workspacesService.deleteFolder(workspaceId, folderId, userId);
  }

  @Post(':id/folders/:folderId/move')
  @ApiOperation({ summary: 'Move a folder' })
  async moveFolder(
    @Param('id') workspaceId: string,
    @Param('folderId') folderId: string,
    @CurrentUser('id') userId: string,
    @Body('parentId') targetParentId: string | null,
  ) {
    return this.workspacesService.moveFolder(workspaceId, folderId, targetParentId, userId);
  }

  // ---- Board operations within workspace ----

  @Get(':id/boards')
  @ApiOperation({ summary: 'List boards in workspace' })
  @ApiQuery({ name: 'folderId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'sortBy', required: false, enum: ['title', 'lastEdited', 'created'] })
  @ApiQuery({ name: 'sortOrder', required: false, enum: ['ASC', 'DESC'] })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async getBoards(
    @Param('id') workspaceId: string,
    @CurrentUser('id') userId: string,
    @Query('folderId') folderId?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: 'title' | 'lastEdited' | 'created',
    @Query('sortOrder') sortOrder?: 'ASC' | 'DESC',
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.workspacesService.getBoardsInWorkspace(workspaceId, userId, {
      folderId: folderId === undefined ? undefined : (folderId || null),
      search,
      sortBy,
      sortOrder,
      page,
      limit,
    });
  }

  @Post(':id/boards/:boardId/move')
  @ApiOperation({ summary: 'Move board to folder' })
  async moveBoard(
    @Param('id') workspaceId: string,
    @Param('boardId') boardId: string,
    @CurrentUser('id') userId: string,
    @Body('folderId') folderId: string | null,
  ) {
    return this.workspacesService.moveBoardToFolder(workspaceId, boardId, folderId, userId);
  }

  @Post(':id/boards/:boardId/transfer')
  @ApiOperation({ summary: 'Transfer board to another workspace' })
  async transferBoard(
    @Param('id') sourceWorkspaceId: string,
    @Param('boardId') boardId: string,
    @CurrentUser('id') userId: string,
    @Body('targetWorkspaceId') targetWorkspaceId: string,
  ) {
    return this.workspacesService.moveBoardToWorkspace(
      boardId, sourceWorkspaceId, targetWorkspaceId, userId,
    );
  }
}
