// ============================================================
// DrawFlow File Uploader Component
// Drag-and-drop file upload with progress, preview, and validation
// ============================================================

'use client';

import React, { useCallback, useState, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import {
  Upload, X, FileText, Image, Film, Music, File,
  CheckCircle, AlertCircle, Loader2,
} from 'lucide-react';
import { clsx } from 'clsx';
import { useFileUpload, UploadProgress } from '@/hooks/useFileUpload';

interface FileUploaderProps {
  boardId: string;
  token?: string;
  elementId?: string;
  onUploadComplete?: (files: any[]) => void;
  onUploadError?: (error: string) => void;
  maxFiles?: number;
  accept?: string[];
  compact?: boolean;
}

interface FilePreview {
  file: File;
  id: string;
  preview?: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  progress: number;
  error?: string;
  result?: any;
}

const FILE_ICONS: Record<string, React.ReactNode> = {
  'image/': <Image size={20} />,
  'video/': <Film size={20} />,
  'audio/': <Music size={20} />,
  'application/pdf': <FileText size={20} />,
  'default': <File size={20} />,
};

function getFileIcon(mimeType: string): React.ReactNode {
  for (const [prefix, icon] of Object.entries(FILE_ICONS)) {
    if (prefix !== 'default' && mimeType.startsWith(prefix)) {
      return icon;
    }
  }
  return FILE_ICONS.default;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export function FileUploader({
  boardId,
  token = 'demo-token',
  elementId,
  onUploadComplete,
  onUploadError,
  maxFiles = 10,
  accept,
  compact = false,
}: FileUploaderProps) {
  const [files, setFiles] = useState<FilePreview[]>([]);
  const { uploadFile, validateFile, supportedTypes } = useFileUpload(boardId, token);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (files.length + acceptedFiles.length > maxFiles) {
      onUploadError?.(`Maximum ${maxFiles} files allowed`);
      return;
    }

    // Create previews
    const newPreviews: FilePreview[] = acceptedFiles.map((file) => ({
      file,
      id: `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
      status: 'pending' as const,
      progress: 0,
    }));

    setFiles((prev) => [...prev, ...newPreviews]);

    // Upload each file
    const results: any[] = [];
    for (const preview of newPreviews) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === preview.id ? { ...f, status: 'uploading' as const } : f,
        ),
      );

      const result = await uploadFile(preview.file, elementId);

      if (result) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === preview.id
              ? { ...f, status: 'done' as const, progress: 100, result }
              : f,
          ),
        );
        results.push(result);
      } else {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === preview.id
              ? { ...f, status: 'error' as const, error: 'Upload failed' }
              : f,
          ),
        );
      }
    }

    if (results.length > 0) {
      onUploadComplete?.(results);
    }
  }, [files.length, maxFiles, uploadFile, elementId, onUploadComplete, onUploadError]);

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: accept ? Object.fromEntries(accept.map((t) => [t, []])) : undefined,
    maxFiles,
    maxSize: 100 * 1024 * 1024, // 100MB absolute max
  });

  const removeFile = (id: string) => {
    setFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file?.preview) {
        URL.revokeObjectURL(file.preview);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  const retryFile = async (preview: FilePreview) => {
    setFiles((prev) =>
      prev.map((f) =>
        f.id === preview.id ? { ...f, status: 'uploading' as const, error: undefined } : f,
      ),
    );

    const result = await uploadFile(preview.file, elementId);
    if (result) {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === preview.id ? { ...f, status: 'done' as const, progress: 100, result } : f,
        ),
      );
      onUploadComplete?.([result]);
    } else {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === preview.id ? { ...f, status: 'error' as const, error: 'Upload failed' } : f,
        ),
      );
    }
  };

  if (compact) {
    return (
      <div
        {...getRootProps()}
        className={clsx(
          'flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed cursor-pointer transition-colors',
          isDragActive
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-surface-600 hover:border-surface-500 hover:bg-surface-800',
        )}
      >
        <input {...getInputProps()} ref={fileInputRef} />
        <Upload size={16} className="text-surface-400" />
        <span className="text-sm text-surface-400">
          {isDragActive ? 'Drop files here...' : 'Upload files'}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={clsx(
          'flex flex-col items-center justify-center gap-3 p-8 rounded-xl border-2 border-dashed cursor-pointer transition-all',
          isDragActive && !isDragReject
            ? 'border-blue-500 bg-blue-500/10'
            : isDragReject
            ? 'border-red-500 bg-red-500/10'
            : 'border-surface-600 hover:border-surface-500 hover:bg-surface-800/50',
        )}
      >
        <input {...getInputProps()} ref={fileInputRef} />
        <Upload size={32} className={clsx(
          isDragActive ? 'text-blue-400' : 'text-surface-500',
        )} />
        <div className="text-center">
          <p className="text-sm text-white">
            {isDragActive
              ? isDragReject
                ? 'Some files are not supported'
                : 'Drop files here...'
              : 'Drag & drop files here, or click to browse'}
          </p>
          <p className="text-xs text-surface-500 mt-1">
            Images, PDFs, Office docs, MP4, MP3 • Max 10MB per file
          </p>
        </div>
      </div>

      {/* File list */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((preview) => (
            <div
              key={preview.id}
              className="flex items-center gap-3 p-3 rounded-lg bg-surface-800 border border-surface-700"
            >
              {/* Preview / Icon */}
              <div className="w-10 h-10 rounded-lg bg-surface-700 flex items-center justify-center shrink-0 overflow-hidden">
                {preview.preview ? (
                  <img
                    src={preview.preview}
                    alt={preview.file.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-surface-400">{getFileIcon(preview.file.type)}</span>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white truncate">{preview.file.name}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-surface-500">
                    {formatBytes(preview.file.size)}
                  </span>
                  {preview.status === 'uploading' && (
                    <span className="text-[10px] text-blue-400">
                      {preview.progress}%
                    </span>
                  )}
                </div>

                {/* Progress bar */}
                {preview.status === 'uploading' && (
                  <div className="w-full h-1 bg-surface-700 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full transition-all duration-300"
                      style={{ width: `${preview.progress}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Status */}
              <div className="shrink-0">
                {preview.status === 'pending' && (
                  <div className="w-5 h-5 rounded-full bg-surface-600" />
                )}
                {preview.status === 'uploading' && (
                  <Loader2 size={18} className="text-blue-400 animate-spin" />
                )}
                {preview.status === 'done' && (
                  <CheckCircle size={18} className="text-green-400" />
                )}
                {preview.status === 'error' && (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => retryFile(preview)}
                      className="text-xs text-blue-400 hover:text-blue-300"
                    >
                      Retry
                    </button>
                    <AlertCircle size={18} className="text-red-400" />
                  </div>
                )}
              </div>

              {/* Remove */}
              {preview.status !== 'uploading' && (
                <button
                  onClick={() => removeFile(preview.id)}
                  className="p-1 rounded hover:bg-surface-700 text-surface-500 hover:text-white transition-colors shrink-0"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
