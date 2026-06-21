import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { AttachmentsService } from '../src/modules/attachments/attachments.service';
import { Attachment } from '../src/modules/attachments/entities/attachment.entity';
import { Board } from '../src/modules/boards/entities/board.entity';
import { StorageService } from '../src/modules/attachments/storage.service';

describe('AttachmentsService', () => {
  let service: AttachmentsService;
  let attachmentRepo: jest.Mocked<Partial<Repository<Attachment>>>;
  let boardRepo: jest.Mocked<Partial<Repository<Board>>>;
  let storageService: jest.Mocked<Partial<StorageService>>;

  const mockBoard: Partial<Board> = {
    id: 'board-uuid',
    title: 'Test Board',
    visibility: 'private',
    createdById: 'user-1',
    collaborators: [{ userId: 'user-1', role: 'owner' }] as any,
    storageUsed: 0,
  };

  const mockAttachment: Partial<Attachment> = {
    id: 'att-uuid',
    boardId: 'board-uuid',
    filename: 'test.png',
    originalName: 'test.png',
    mimeType: 'image/png',
    size: 1024,
    url: 'https://example.com/test.png',
    thumbnailUrl: null,
    metadata: {},
    version: 1,
    createdById: 'user-1',
  };

  beforeEach(async () => {
    attachmentRepo = {
      findOne: jest.fn(),
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
      count: jest.fn(),
    };

    boardRepo = {
      findOne: jest.fn().mockResolvedValue(mockBoard),
      update: jest.fn(),
    };

    storageService = {
      generateUploadUrl: jest.fn().mockResolvedValue({
        uploadUrl: 'https://signed-upload-url',
        fileKey: 'boards/board-uuid/image/uuid/test.png',
        publicUrl: 'https://example.com/test.png',
        expiresIn: 3600,
      }),
      generateDownloadUrl: jest.fn().mockResolvedValue({
        downloadUrl: 'https://signed-download-url',
        expiresIn: 3600,
      }),
      deleteFile: jest.fn().mockResolvedValue(undefined),
      fileExists: jest.fn().mockResolvedValue(true),
      getFileMetadata: jest.fn().mockResolvedValue({
        size: 1024,
        mimeType: 'image/png',
        lastModified: new Date(),
        metadata: {},
      }),
      copyFile: jest.fn().mockResolvedValue(undefined),
      validateFileUpload: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttachmentsService,
        { provide: getRepositoryToken(Attachment), useValue: attachmentRepo },
        { provide: getRepositoryToken(Board), useValue: boardRepo },
        { provide: StorageService, useValue: storageService },
      ],
    }).compile();

    service = module.get<AttachmentsService>(AttachmentsService);
  });

  describe('getSignedUploadUrl', () => {
    it('should generate a signed upload URL', async () => {
      const result = await service.getSignedUploadUrl(
        'board-uuid', 'user-1', 'test.png', 'image/png', 1024,
      );

      expect(result).toHaveProperty('uploadUrl');
      expect(result).toHaveProperty('fileKey');
      expect(result).toHaveProperty('publicUrl');
      expect(result).toHaveProperty('attachmentId');
      expect(storageService.generateUploadUrl).toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('should create an attachment record', async () => {
      const result = await service.create(
        {
          boardId: 'board-uuid',
          filename: 'test.png',
          originalName: 'test.png',
          mimeType: 'image/png',
          size: 1024,
          url: 'https://example.com/test.png',
        },
        'user-1',
      );

      expect(result).toBeDefined();
      expect(attachmentRepo.save).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return an attachment', async () => {
      attachmentRepo.findOne!.mockResolvedValue(mockAttachment as Attachment);

      const result = await service.findOne('att-uuid', 'user-1');
      expect(result).toBeDefined();
      expect(result.id).toBe('att-uuid');
    });

    it('should throw NotFoundException for non-existent attachment', async () => {
      attachmentRepo.findOne!.mockResolvedValue(null);

      await expect(
        service.findOne('nonexistent', 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('delete', () => {
    it('should delete an attachment', async () => {
      attachmentRepo.findOne!.mockResolvedValue(mockAttachment as Attachment);

      await service.delete('att-uuid', 'user-1');

      expect(storageService.deleteFile).toHaveBeenCalled();
      expect(attachmentRepo.remove).toHaveBeenCalled();
    });

    it('should throw ForbiddenException for non-owner', async () => {
      attachmentRepo.findOne!.mockResolvedValue({
        ...mockAttachment,
        createdById: 'user-2',
      } as Attachment);

      await expect(
        service.delete('att-uuid', 'user-3'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getBoardStorageUsage', () => {
    it('should calculate storage usage by type', async () => {
      attachmentRepo.find!.mockResolvedValue([
        { ...mockAttachment, size: 1024, mimeType: 'image/png' },
        { ...mockAttachment, id: 'att-2', size: 2048, mimeType: 'application/pdf' },
      ] as Attachment[]);

      const result = await service.getBoardStorageUsage('board-uuid', 'user-1');

      expect(result.totalSize).toBe(3072);
      expect(result.fileCount).toBe(2);
      expect(result.byType.image).toEqual({ count: 1, size: 1024 });
      expect(result.byType.document).toEqual({ count: 1, size: 2048 });
    });
  });
});
