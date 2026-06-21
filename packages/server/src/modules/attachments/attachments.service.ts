// ============================================================
// DrawFlow Attachments Service
// Manages file uploads, attachments, and board file operations
// ============================================================

import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { Attachment } from './entities/attachment.entity';
import { Board } from '../boards/entities/board.entity';
import { StorageService, SignedUploadUrl, ALL_SUPPORTED_TYPES } from './storage.service';

export interface CreateAttachmentDto {
  boardId: string;
  elementId?: string | null;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AttachmentQueryOptions {
  boardId?: string;
  elementId?: string;
  mimeType?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AttachmentsService {
  constructor(
    @InjectRepository(Attachment)
    private readonly attachmentRepo: Repository<Attachment>,
    @InjectRepository(Board)
    private readonly boardRepo: Repository<Board>,
    private readonly storageService: StorageService,
  ) {}

  // ========================================
  // Signed URL Generation
  // ========================================

  async getSignedUploadUrl(
    boardId: string,
    userId: string,
    fileName: string,
    mimeType: string,
    size: number,
  ): Promise<SignedUploadUrl & { attachmentId: string }> {
    await this.verifyBoardAccess(boardId, userId);

    const attachmentId = uuidv4();
    const uploadInfo = await this.storageService.generateUploadUrl(
      boardId, fileName, mimeType, size,
    );

    return { ...uploadInfo, attachmentId };
  }

  // ========================================
  // Attachment CRUD
  // ========================================

  async create(dto: CreateAttachmentDto, userId: string): Promise<Attachment> {
    await this.verifyBoardAccess(dto.boardId, userId);

    const attachment = this.attachmentRepo.create({
      id: uuidv4(),
      boardId: dto.boardId,
      elementId: dto.elementId || null,
      filename: dto.filename,
      originalName: dto.originalName,
      mimeType: dto.mimeType,
      size: dto.size,
      url: dto.url,
      thumbnailUrl: dto.thumbnailUrl || null,
      metadata: dto.metadata || {},
      version: 1,
      createdById: userId,
    });

    const saved = await this.attachmentRepo.save(attachment);

    // Update board storage usage
    await this.updateBoardStorage(dto.boardId);

    return saved;
  }

  async confirmUpload(
    attachmentId: string, boardId: string, userId: string,
    fileKey: string, size: number,
  ): Promise<Attachment> {
    await this.verifyBoardAccess(boardId, userId);

    // Verify the file exists in R2
    const exists = await this.storageService.fileExists(fileKey);
    if (!exists) {
      throw new BadRequestException('File not found in storage. Please upload first.');
    }

    const metadata = await this.storageService.getFileMetadata(fileKey);

    const attachment = this.attachmentRepo.create({
      id: attachmentId,
      boardId,
      filename: fileKey.split('/').pop() || fileKey,
      originalName: fileKey.split('/').pop() || fileKey,
      mimeType: metadata?.mimeType || 'application/octet-stream',
      size: metadata?.size || size,
      url: this.storageService['getPublicUrl'](fileKey),
      thumbnailUrl: null,
      metadata: metadata?.metadata || {},
      version: 1,
      createdById: userId,
    });

    return this.attachmentRepo.save(attachment);
  }

  async findAll(options: AttachmentQueryOptions, userId: string): Promise<{
    attachments: Attachment[];
    total: number;
  }> {
    const { boardId, elementId, mimeType, page = 1, limit = 20 } = options;

    const qb = this.attachmentRepo.createQueryBuilder('attachment');

    if (boardId) {
      await this.verifyBoardAccess(boardId, userId);
      qb.andWhere('attachment.board_id = :boardId', { boardId });
    }

    if (elementId) {
      qb.andWhere('attachment.element_id = :elementId', { elementId });
    }

    if (mimeType) {
      qb.andWhere('attachment.mime_type = :mimeType', { mimeType });
    }

    qb.orderBy('attachment.created_at', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [attachments, total] = await qb.getManyAndCount();
    return { attachments, total };
  }

  async findOne(attachmentId: string, userId: string): Promise<Attachment> {
    const attachment = await this.attachmentRepo.findOne({
      where: { id: attachmentId },
    });

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    await this.verifyBoardAccess(attachment.boardId, userId);
    return attachment;
  }

  async getAttachmentWithDownloadUrl(
    attachmentId: string, userId: string, expiresIn: number = 3600,
  ): Promise<Attachment & { downloadUrl: string }> {
    const attachment = await this.findOne(attachmentId, userId);

    // Extract file key from URL
    const fileKey = this.extractKeyFromUrl(attachment.url);
    const { downloadUrl } = await this.storageService.generateDownloadUrl(fileKey, expiresIn);

    return { ...attachment, downloadUrl } as any;
  }

  async delete(attachmentId: string, userId: string): Promise<void> {
    const attachment = await this.findOne(attachmentId, userId);

    // Check if user is board owner or attachment creator
    const board = await this.boardRepo.findOne({ where: { id: attachment.boardId } });
    if (board?.createdById !== userId && attachment.createdById !== userId) {
      throw new ForbiddenException('Only the board owner or file creator can delete files');
    }

    // Delete from R2
    const fileKey = this.extractKeyFromUrl(attachment.url);
    try {
      await this.storageService.deleteFile(fileKey);
    } catch {
      // File may already be deleted, continue
    }

    // Delete thumbnail if exists
    if (attachment.thumbnailUrl) {
      try {
        const thumbKey = this.extractKeyFromUrl(attachment.thumbnailUrl);
        await this.storageService.deleteFile(thumbKey);
      } catch {
        // Thumbnail may not exist
      }
    }

    await this.attachmentRepo.remove(attachment);
    await this.updateBoardStorage(attachment.boardId);
  }

  async getBoardAttachments(boardId: string, userId: string): Promise<Attachment[]> {
    await this.verifyBoardAccess(boardId, userId);
    return this.attachmentRepo.find({
      where: { boardId },
      order: { createdAt: 'DESC' },
    });
  }

  async getElementAttachments(elementId: string, boardId: string, userId: string): Promise<Attachment[]> {
    await this.verifyBoardAccess(boardId, userId);
    return this.attachmentRepo.find({
      where: { elementId, boardId },
      order: { createdAt: 'DESC' },
    });
  }

  // ========================================
  // Board file operations
  // ========================================

  async duplicateBoardAttachments(
    sourceBoardId: string,
    targetBoardId: string,
    userId: string,
  ): Promise<Attachment[]> {
    await this.verifyBoardAccess(sourceBoardId, userId);
    await this.verifyBoardAccess(targetBoardId, userId);

    const sourceAttachments = await this.attachmentRepo.find({
      where: { boardId: sourceBoardId },
    });

    const newAttachments: Attachment[] = [];

    for (const attachment of sourceAttachments) {
      const sourceKey = this.extractKeyFromUrl(attachment.url);
      const targetKey = sourceKey.replace(
        `boards/${sourceBoardId}/`,
        `boards/${targetBoardId}/`,
      );

      // Copy file in R2
      try {
        await this.storageService.copyFile(sourceKey, targetKey);
      } catch {
        // Skip files that can't be copied
        continue;
      }

      const newAttachment = this.attachmentRepo.create({
        id: uuidv4(),
        boardId: targetBoardId,
        elementId: null, // Element IDs change on duplicate
        filename: attachment.filename,
        originalName: attachment.originalName,
        mimeType: attachment.mimeType,
        size: attachment.size,
        url: this.storageService['getPublicUrl'](targetKey),
        thumbnailUrl: attachment.thumbnailUrl
          ? attachment.thumbnailUrl.replace(
              `boards/${sourceBoardId}/`,
              `boards/${targetBoardId}/`,
            )
          : null,
        metadata: { ...attachment.metadata, duplicatedFrom: attachment.id },
        version: 1,
        createdById: userId,
      });

      newAttachments.push(newAttachment);
    }

    if (newAttachments.length > 0) {
      await this.attachmentRepo.save(newAttachments);
    }

    return newAttachments;
  }

  async deleteBoardAttachments(boardId: string, userId: string): Promise<void> {
    await this.verifyBoardAccess(boardId, userId);

    const attachments = await this.attachmentRepo.find({ where: { boardId } });

    for (const attachment of attachments) {
      const fileKey = this.extractKeyFromUrl(attachment.url);
      try {
        await this.storageService.deleteFile(fileKey);
      } catch {
        // Continue even if file deletion fails
      }
    }

    await this.attachmentRepo.delete({ boardId });
  }

  async getBoardStorageUsage(boardId: string, userId: string): Promise<{
    totalSize: number;
    fileCount: number;
    byType: Record<string, { count: number; size: number }>;
  }> {
    await this.verifyBoardAccess(boardId, userId);

    const attachments = await this.attachmentRepo.find({ where: { boardId } });

    const byType: Record<string, { count: number; size: number }> = {};
    let totalSize = 0;

    for (const attachment of attachments) {
      totalSize += attachment.size;

      const category = this.categorizeMimeType(attachment.mimeType);
      if (!byType[category]) {
        byType[category] = { count: 0, size: 0 };
      }
      byType[category].count++;
      byType[category].size += attachment.size;
    }

    return { totalSize, fileCount: attachments.length, byType };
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

  private async updateBoardStorage(boardId: string): Promise<void> {
    const attachments = await this.attachmentRepo.find({ where: { boardId } });
    const totalSize = attachments.reduce((sum, a) => sum + a.size, 0);

    await this.boardRepo.update(boardId, { storageUsed: totalSize } as any);
  }

  private extractKeyFromUrl(url: string): string {
    // Extract the file key from the public URL
    // URL format: https://public-url/boards/boardId/category/uuid/filename
    try {
      const urlObj = new URL(url);
      return urlObj.pathname.startsWith('/') ? urlObj.pathname.substring(1) : urlObj.pathname;
    } catch {
      return url;
    }
  }

  private categorizeMimeType(mimeType: string): string {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('sheet') || mimeType.includes('presentation')) {
      return 'document';
    }
    return 'other';
  }
}
