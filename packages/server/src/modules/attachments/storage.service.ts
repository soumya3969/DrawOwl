// ============================================================
// DrawFlow Cloudflare R2 Storage Service
// Handles signed uploads/downloads, file versioning, image optimization
// ============================================================

import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  CopyObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';

export interface FileUploadConfig {
  maxFileSize: number;
  allowedMimeTypes: string[];
}

export interface SignedUploadUrl {
  uploadUrl: string;
  fileKey: string;
  publicUrl: string;
  expiresIn: number;
}

export interface SignedDownloadUrl {
  downloadUrl: string;
  expiresIn: number;
}

export interface StoredFile {
  key: string;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  size: number;
  originalName: string;
}

// Supported file types
export const SUPPORTED_IMAGE_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/svg+xml',
  'image/webp',
  'image/gif',
];

export const SUPPORTED_DOCUMENT_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // XLSX
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // PPTX
];

export const SUPPORTED_MEDIA_TYPES = [
  'video/mp4',
  'audio/mpeg',
];

export const ALL_SUPPORTED_TYPES = [
  ...SUPPORTED_IMAGE_TYPES,
  ...SUPPORTED_DOCUMENT_TYPES,
  ...SUPPORTED_MEDIA_TYPES,
];

const MAX_FILE_SIZES: Record<string, number> = {
  image: 10 * 1024 * 1024,       // 10MB
  document: 50 * 1024 * 1024,    // 50MB
  media: 100 * 1024 * 1024,      // 100MB
};

@Injectable()
export class StorageService {
  private readonly s3Client: S3Client;
  private readonly bucket: string;
  private readonly publicUrl: string;
  private readonly accountId: string;

  constructor(private readonly configService: ConfigService) {
    this.accountId = this.configService.get('app.cloudflare.r2.accountId', '');
    this.bucket = this.configService.get('app.cloudflare.r2.bucket', 'drawflow');
    this.publicUrl = this.configService.get('app.cloudflare.r2.publicUrl', '');

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${this.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: this.configService.get('app.cloudflare.r2.accessKeyId', ''),
        secretAccessKey: this.configService.get('app.cloudflare.r2.secretAccessKey', ''),
      },
    });
  }

  // ========================================
  // Signed URL Generation
  // ========================================

  async generateUploadUrl(
    boardId: string,
    fileName: string,
    mimeType: string,
    size: number,
  ): Promise<SignedUploadUrl> {
    this.validateFileUpload(mimeType, size);

    const fileKey = this.generateFileKey(boardId, fileName, mimeType);
    const publicUrl = this.getPublicUrl(fileKey);

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: fileKey,
      ContentType: mimeType,
      Metadata: {
        boardId,
        originalName: fileName,
      },
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: 3600, // 1 hour
    });

    return {
      uploadUrl,
      fileKey,
      publicUrl,
      expiresIn: 3600,
    };
  }

  async generateDownloadUrl(fileKey: string, expiresIn: number = 3600): Promise<SignedDownloadUrl> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: fileKey,
    });

    const downloadUrl = await getSignedUrl(this.s3Client, command, { expiresIn });

    return { downloadUrl, expiresIn };
  }

  // ========================================
  // File Operations
  // ========================================

  async deleteFile(fileKey: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: fileKey,
    });

    await this.s3Client.send(command);
  }

  async deleteFiles(fileKeys: string[]): Promise<void> {
    await Promise.all(fileKeys.map((key) => this.deleteFile(key)));
  }

  async getFileMetadata(fileKey: string): Promise<{
    size: number;
    mimeType: string;
    lastModified: Date;
    metadata: Record<string, string>;
  } | null> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: fileKey,
      });

      const response = await this.s3Client.send(command);

      return {
        size: response.ContentLength || 0,
        mimeType: response.ContentType || 'application/octet-stream',
        lastModified: response.LastModified || new Date(),
        metadata: response.Metadata || {},
      };
    } catch {
      return null;
    }
  }

  async copyFile(sourceKey: string, destinationKey: string): Promise<void> {
    const command = new CopyObjectCommand({
      Bucket: this.bucket,
      CopySource: `${this.bucket}/${sourceKey}`,
      Key: destinationKey,
    });

    await this.s3Client.send(command);
  }

  async fileExists(fileKey: string): Promise<boolean> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: fileKey,
      });
      await this.s3Client.send(command);
      return true;
    } catch {
      return false;
    }
  }

  // ========================================
  // Board-specific helpers
  // ========================================

  async deleteBoardFiles(boardId: string): Promise<void> {
    // In production, you'd list all objects with the board prefix and delete them
    // For now, individual file deletion is handled by the attachment service
  }

  async duplicateBoardFiles(
    sourceBoardId: string,
    targetBoardId: string,
    fileKeys: string[],
  ): Promise<Map<string, string>> {
    const keyMapping = new Map<string, string>();

    for (const sourceKey of fileKeys) {
      const fileName = sourceKey.split('/').pop() || '';
      const mimeType = this.getMimeTypeFromKey(sourceKey);
      const targetKey = this.generateFileKey(targetBoardId, fileName, mimeType);

      await this.copyFile(sourceKey, targetKey);
      keyMapping.set(sourceKey, targetKey);
    }

    return keyMapping;
  }

  // ========================================
  // Validation
  // ========================================

  validateFileUpload(mimeType: string, size: number): void {
    if (!ALL_SUPPORTED_TYPES.includes(mimeType)) {
      throw new BadRequestException(
        `File type "${mimeType}" is not supported. Supported types: ${ALL_SUPPORTED_TYPES.join(', ')}`,
      );
    }

    const category = this.getFileCategory(mimeType);
    const maxSize = MAX_FILE_SIZES[category] || MAX_FILE_SIZES.image;

    if (size > maxSize) {
      throw new BadRequestException(
        `File size ${this.formatBytes(size)} exceeds maximum ${this.formatBytes(maxSize)} for ${category} files`,
      );
    }
  }

  // ========================================
  // Helpers
  // ========================================

  private generateFileKey(boardId: string, fileName: string, mimeType: string): string {
    const ext = this.getExtensionFromMimeType(mimeType) || this.getExtensionFromName(fileName);
    const id = uuidv4();
    const sanitizedName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_').substring(0, 100);
    const category = this.getFileCategory(mimeType);
    return `boards/${boardId}/${category}/${id}/${sanitizedName}${ext ? `.${ext}` : ''}`;
  }

  private getPublicUrl(fileKey: string): string {
    if (this.publicUrl) {
      return `${this.publicUrl}/${fileKey}`;
    }
    return `https://${this.bucket}.${this.accountId}.r2.cloudflarestorage.com/${fileKey}`;
  }

  private getFileCategory(mimeType: string): 'image' | 'document' | 'media' {
    if (SUPPORTED_IMAGE_TYPES.includes(mimeType)) return 'image';
    if (SUPPORTED_DOCUMENT_TYPES.includes(mimeType)) return 'document';
    return 'media';
  }

  private getExtensionFromMimeType(mimeType: string): string {
    const map: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/svg+xml': 'svg',
      'image/webp': 'webp',
      'image/gif': 'gif',
      'application/pdf': 'pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
      'video/mp4': 'mp4',
      'audio/mpeg': 'mp3',
    };
    return map[mimeType] || '';
  }

  private getExtensionFromName(fileName: string): string {
    const parts = fileName.split('.');
    return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
  }

  private getMimeTypeFromKey(key: string): string {
    const ext = key.split('.').pop()?.toLowerCase() || '';
    const map: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      svg: 'image/svg+xml',
      webp: 'image/webp',
      gif: 'image/gif',
      pdf: 'application/pdf',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      mp4: 'video/mp4',
      mp3: 'audio/mpeg',
    };
    return map[ext] || 'application/octet-stream';
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}
