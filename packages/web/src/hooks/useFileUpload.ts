// ============================================================
// DrawFlow File Upload Hook
// Handles signed URL uploads to Cloudflare R2
// ============================================================

import { useState, useCallback } from 'react';

export interface UploadProgress {
  status: 'idle' | 'requesting' | 'uploading' | 'confirming' | 'done' | 'error';
  progress: number; // 0-100
  error?: string;
}

export interface UploadedFile {
  id: string;
  url: string;
  thumbnailUrl: string | null;
  mimeType: string;
  size: number;
  originalName: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const SUPPORTED_TYPES = [
  'image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp', 'image/gif',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'video/mp4', 'audio/mpeg',
];

const MAX_FILE_SIZES: Record<string, number> = {
  image: 10 * 1024 * 1024,
  document: 50 * 1024 * 1024,
  media: 100 * 1024 * 1024,
};

export function useFileUpload(boardId: string, token: string = 'demo-token') {
  const [uploadState, setUploadState] = useState<UploadProgress>({
    status: 'idle',
    progress: 0,
  });

  const getAuthHeaders = useCallback(() => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }), [token]);

  const validateFile = useCallback((file: File): string | null => {
    if (!SUPPORTED_TYPES.includes(file.type)) {
      return `File type "${file.type}" is not supported`;
    }
    const category = file.type.startsWith('image/') ? 'image'
      : file.type.startsWith('video/') || file.type.startsWith('audio/') ? 'media'
      : 'document';
    const maxSize = MAX_FILE_SIZES[category] || MAX_FILE_SIZES.image;
    if (file.size > maxSize) {
      return `File size ${formatBytes(file.size)} exceeds maximum ${formatBytes(maxSize)}`;
    }
    return null;
  }, []);

  const uploadFile = useCallback(async (
    file: File,
    elementId?: string,
  ): Promise<UploadedFile | null> => {
    // Validate
    const error = validateFile(file);
    if (error) {
      setUploadState({ status: 'error', progress: 0, error });
      return null;
    }

    try {
      // Step 1: Get signed upload URL
      setUploadState({ status: 'requesting', progress: 0 });

      const urlResponse = await fetch(`${API_URL}/attachments/upload-url`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          boardId,
          fileName: file.name,
          mimeType: file.type,
          size: file.size,
        }),
      });

      if (!urlResponse.ok) {
        throw new Error('Failed to get upload URL');
      }

      const { uploadUrl, fileKey, publicUrl, attachmentId } = await urlResponse.json();

      // Step 2: Upload file directly to R2
      setUploadState({ status: 'uploading', progress: 0 });

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type);

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded / event.total) * 100);
            setUploadState({ status: 'uploading', progress });
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        };

        xhr.onerror = () => reject(new Error('Upload failed'));
        xhr.send(file);
      });

      // Step 3: Confirm upload
      setUploadState({ status: 'confirming', progress: 100 });

      const confirmResponse = await fetch(`${API_URL}/attachments/confirm-upload`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          attachmentId,
          boardId,
          fileKey,
          size: file.size,
        }),
      });

      if (!confirmResponse.ok) {
        throw new Error('Failed to confirm upload');
      }

      const attachment = await confirmResponse.json();

      setUploadState({ status: 'done', progress: 100 });

      return {
        id: attachment.id,
        url: attachment.url,
        thumbnailUrl: attachment.thumbnailUrl,
        mimeType: attachment.mimeType,
        size: attachment.size,
        originalName: attachment.originalName,
      };
    } catch (err: any) {
      setUploadState({ status: 'error', progress: 0, error: err.message });
      return null;
    }
  }, [boardId, validateFile, getAuthHeaders]);

  const uploadMultiple = useCallback(async (
    files: File[],
    elementId?: string,
  ): Promise<UploadedFile[]> => {
    const results: UploadedFile[] = [];

    for (const file of files) {
      const result = await uploadFile(file, elementId);
      if (result) results.push(result);
    }

    return results;
  }, [uploadFile]);

  const reset = useCallback(() => {
    setUploadState({ status: 'idle', progress: 0 });
  }, []);

  return {
    uploadState,
    uploadFile,
    uploadMultiple,
    validateFile,
    reset,
    supportedTypes: SUPPORTED_TYPES,
  };
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
