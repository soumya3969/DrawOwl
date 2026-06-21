// ============================================================
// DrawFlow Audit Log Controller
// REST API for querying audit logs
// ============================================================

import {
  Controller, Get, Query, UseGuards, Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@ApiTags('Audit Logs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'Query audit logs' })
  @ApiQuery({ name: 'workspaceId', required: false })
  @ApiQuery({ name: 'boardId', required: false })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'action', required: false })
  @ApiQuery({ name: 'entityType', required: false })
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async query(
    @CurrentUser('id') userId: string,
    @Query('workspaceId') workspaceId?: string,
    @Query('boardId') boardId?: string,
    @Query('queryUserId') queryUserId?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.auditService.query({
      workspaceId,
      boardId,
      userId: queryUserId,
      action,
      entityType,
      startDate,
      endDate,
      page,
      limit,
    });
  }

  @Get('board/:boardId')
  @ApiOperation({ summary: 'Get activity for a specific board' })
  async getBoardActivity(
    @Param('boardId') boardId: string,
    @Query('limit') limit?: number,
  ) {
    return this.auditService.getBoardActivity(boardId, limit);
  }

  @Get('workspace/:workspaceId')
  @ApiOperation({ summary: 'Get activity for a workspace' })
  async getWorkspaceActivity(
    @Param('workspaceId') workspaceId: string,
    @Query('limit') limit?: number,
  ) {
    return this.auditService.getWorkspaceActivity(workspaceId, limit);
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get activity for a user' })
  async getUserActivity(
    @Param('userId') targetUserId: string,
    @Query('limit') limit?: number,
  ) {
    return this.auditService.getUserActivity(targetUserId, limit);
  }
}
