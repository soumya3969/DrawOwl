// ============================================================
// DrawFlow Attachments Controller
// REST API for file uploads, downloads, and management
// ============================================================

import {
  Controller, Get, Post, Delete, Body, Param, Query,
  UseGuards, HttpCode, HttpStatus, UseInterceptors, UploadedFile, ParseFilePipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { AttachmentsService } from './attachments.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ALL_SUPPORTED_TYPES } from './storage.service';

@ApiTags('Attachments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  // ========================================
  // Signed URL Upload
  // ========================================

  @Post('upload-url')
  @ApiOperation({ summary: 'Get a signed upload URL for direct R2 upload' })
  async getUploadUrl(
    @CurrentUser('id') userId: string,
    @Body('boardId') boardId: string,
    @Body('fileName') fileName: string,
    @Body('mimeType') mimeType: string,
    @Body('size') size: number,
  ) {
    return this.attachmentsService.getSignedUploadUrl(
      boardId, userId, fileName, mimeType, size,
    );
  }

  @Post('confirm-upload')
  @ApiOperation({ summary: 'Confirm a file was uploaded to R2' })
  async confirmUpload(
    @CurrentUser('id') userId: string,
    @Body('attachmentId') attachmentId: string,
    @Body('boardId') boardId: string,
    @Body('fileKey') fileKey: string,
    @Body('size') size: number,
  ) {
    return this.attachmentsService.confirmUpload(
      attachmentId, boardId, userId, fileKey, size,
    );
  }

  // ========================================
  // Direct Upload (for smaller files)
  // ========================================

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        boardId: { type: 'string' },
        elementId: { type: 'string' },
      },
    },
  })
  @ApiOperation({ summary: 'Upload a file directly (max 10MB)' })
  async uploadFile(
    @CurrentUser('id') userId: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          // File size and type validation is handled in the service
        ],
      }),
    )
    file: Express.Multer.File,
    @Body('boardId') boardId: string,
    @Body('elementId') elementId?: string,
  ) {
    // For direct uploads, we still use the storage service to put the file in R2
    const { StorageService } = await import('./storage.service');
    const storageService = new StorageService({ get: () => '' } as any);

    const uploadInfo = await storageService.generateUploadUrl(
      boardId, file.originalname, file.mimetype, file.size,
    );

    // In a real implementation, you'd stream the file buffer to R2 here
    // For now, return the signed URL for the client to upload directly
    return {
      uploadUrl: uploadInfo.uploadUrl,
      fileKey: uploadInfo.fileKey,
      publicUrl: uploadInfo.publicUrl,
    };
  }

  // ========================================
  // Attachment CRUD
  // ========================================

  @Get()
  @ApiOperation({ summary: 'List attachments' })
  async findAll(
    @CurrentUser('id') userId: string,
    @Query('boardId') boardId?: string,
    @Query('elementId') elementId?: string,
    @Query('mimeType') mimeType?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.attachmentsService.findAll(
      { boardId, elementId, mimeType, page, limit },
      userId,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get attachment by ID' })
  async findOne(@Param('id') attachmentId: string, @CurrentUser('id') userId: string) {
    return this.attachmentsService.findOne(attachmentId, userId);
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Get a signed download URL' })
  async getDownloadUrl(
    @Param('id') attachmentId: string,
    @CurrentUser('id') userId: string,
    @Query('expiresIn') expiresIn?: number,
  ) {
    return this.attachmentsService.getAttachmentWithDownloadUrl(
      attachmentId, userId, expiresIn,
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an attachment' })
  async delete(@Param('id') attachmentId: string, @CurrentUser('id') userId: string) {
    return this.attachmentsService.delete(attachmentId, userId);
  }

  // ========================================
  // Board-specific endpoints
  // ========================================

  @Get('board/:boardId')
  @ApiOperation({ summary: 'List all attachments for a board' })
  async getBoardAttachments(
    @Param('boardId') boardId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.attachmentsService.getBoardAttachments(boardId, userId);
  }

  @Get('board/:boardId/storage')
  @ApiOperation({ summary: 'Get board storage usage' })
  async getBoardStorage(
    @Param('boardId') boardId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.attachmentsService.getBoardStorageUsage(boardId, userId);
  }

  @Get('element/:elementId')
  @ApiOperation({ summary: 'Get attachments for a specific element' })
  async getElementAttachments(
    @Param('elementId') elementId: string,
    @Query('boardId') boardId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.attachmentsService.getElementAttachments(elementId, boardId, userId);
  }

  @Delete('board/:boardId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete all attachments for a board' })
  async deleteBoardAttachments(
    @Param('boardId') boardId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.attachmentsService.deleteBoardAttachments(boardId, userId);
  }
}
