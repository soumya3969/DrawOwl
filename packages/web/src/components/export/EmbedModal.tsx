// ============================================================
// DrawFlow Embed Modal
// Embed YouTube, Loom, Figma, Google Docs, Google Sheets, Notion
// ============================================================

'use client';

import React, { useState } from 'react';
import {
  X, Link, Video as Youtube, Globe, FileText, Check, AlertCircle,
} from 'lucide-react';
import { clsx } from 'clsx';

interface EmbedModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEmbed: (embedData: EmbedData) => void;
}

export interface EmbedData {
  type: 'youtube' | 'loom' | 'figma' | 'google-docs' | 'google-sheets' | 'notion' | 'generic';
  url: string;
  title: string;
  embedUrl: string;
  thumbnailUrl?: string;
}

const embedProviders = [
  { type: 'youtube' as const, label: 'YouTube', icon: <Youtube size={18} />, placeholder: 'https://youtube.com/watch?v=...', color: '#FF0000' },
  { type: 'loom' as const, label: 'Loom', icon: <Globe size={18} />, placeholder: 'https://loom.com/share/...', color: '#625DF5' },
  { type: 'figma' as const, label: 'Figma', icon: <Globe size={18} />, placeholder: 'https://figma.com/file/...', color: '#F24E1E' },
  { type: 'google-docs' as const, label: 'Google Docs', icon: <FileText size={18} />, placeholder: 'https://docs.google.com/document/...', color: '#4285F4' },
  { type: 'google-sheets' as const, label: 'Google Sheets', icon: <FileText size={18} />, placeholder: 'https://docs.google.com/spreadsheets/...', color: '#0F9D58' },
  { type: 'notion' as const, label: 'Notion', icon: <FileText size={18} />, placeholder: 'https://notion.so/...', color: '#000000' },
];

export function EmbedModal({ isOpen, onClose, onEmbed }: EmbedModalProps) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<string | null>(null);

  if (!isOpen) return null;

  const detectProvider = (inputUrl: string): EmbedData | null => {
    try {
      const urlObj = new URL(inputUrl);

      // YouTube
      if (urlObj.hostname.includes('youtube.com') || urlObj.hostname.includes('youtu.be')) {
        const videoId = urlObj.hostname.includes('youtu.be')
          ? urlObj.pathname.substring(1)
          : new URLSearchParams(urlObj.search).get('v');
        if (videoId) {
          return {
            type: 'youtube',
            url: inputUrl,
            title: title || 'YouTube Video',
            embedUrl: `https://www.youtube.com/embed/${videoId}`,
            thumbnailUrl: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
          };
        }
      }

      // Loom
      if (urlObj.hostname.includes('loom.com')) {
        const shareId = urlObj.pathname.split('/').pop();
        if (shareId) {
          return {
            type: 'loom',
            url: inputUrl,
            title: title || 'Loom Video',
            embedUrl: `https://www.loom.com/embed/${shareId}`,
          };
        }
      }

      // Figma
      if (urlObj.hostname.includes('figma.com')) {
        return {
          type: 'figma',
          url: inputUrl,
          title: title || 'Figma Design',
          embedUrl: `https://www.figma.com/embed?embed_host=drawflow&url=${encodeURIComponent(inputUrl)}`,
        };
      }

      // Google Docs
      if (urlObj.hostname.includes('docs.google.com') && urlObj.pathname.includes('/document/')) {
        const docId = urlObj.pathname.split('/')[3];
        return {
          type: 'google-docs',
          url: inputUrl,
          title: title || 'Google Doc',
          embedUrl: `https://docs.google.com/document/d/${docId}/preview`,
        };
      }

      // Google Sheets
      if (urlObj.hostname.includes('docs.google.com') && urlObj.pathname.includes('/spreadsheets/')) {
        const sheetId = urlObj.pathname.split('/')[3];
        return {
          type: 'google-sheets',
          url: inputUrl,
          title: title || 'Google Sheet',
          embedUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/preview`,
        };
      }

      // Notion
      if (urlObj.hostname.includes('notion.so')) {
        return {
          type: 'notion',
          url: inputUrl,
          title: title || 'Notion Page',
          embedUrl: inputUrl,
        };
      }

      // Generic iframe
      return {
        type: 'generic',
        url: inputUrl,
        title: title || 'Embedded Content',
        embedUrl: inputUrl,
      };
    } catch {
      return null;
    }
  };

  const handleEmbed = () => {
    setError(null);

    if (!url.trim()) {
      setError('Please enter a URL');
      return;
    }

    const embedData = detectProvider(url.trim());
    if (!embedData) {
      setError('Could not detect the URL format. Please check and try again.');
      return;
    }

    onEmbed(embedData);
    setUrl('');
    setTitle('');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-surface-800 rounded-xl border border-surface-700 w-[480px] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-700">
          <h2 className="text-lg font-semibold text-white">Embed Content</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-surface-700 text-surface-400 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Provider icons */}
          <div className="flex flex-wrap gap-2">
            {embedProviders.map((provider) => (
              <button
                key={provider.type}
                onClick={() => setSelectedProvider(provider.type)}
                className={clsx(
                  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                  selectedProvider === provider.type
                    ? 'border-blue-500 bg-blue-600/20 text-blue-400'
                    : 'border-surface-700 text-surface-400 hover:border-surface-600',
                )}
              >
                {provider.icon}
                {provider.label}
              </button>
            ))}
          </div>

          {/* URL input */}
          <div>
            <label className="text-sm font-medium text-white mb-1.5 block">URL</label>
            <div className="relative">
              <Link size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-surface-500" />
              <input
                type="url"
                placeholder="Paste a link to embed..."
                value={url}
                onChange={(e) => { setUrl(e.target.value); setError(null); }}
                className="w-full bg-surface-900 border border-surface-700 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500"
                autoFocus
              />
            </div>
          </div>

          {/* Title input */}
          <div>
            <label className="text-sm font-medium text-white mb-1.5 block">Title (optional)</label>
            <input
              type="text"
              placeholder="Custom title for the embed"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30">
              <AlertCircle size={16} className="text-red-400 shrink-0" />
              <span className="text-sm text-red-400">{error}</span>
            </div>
          )}

          {/* Supported platforms */}
          <div className="text-[11px] text-surface-500">
            Supported: YouTube, Loom, Figma, Google Docs, Google Sheets, Notion, and any embeddable URL
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-surface-700 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-sm text-surface-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleEmbed}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <Check size={14} />
            Embed
          </button>
        </div>
      </div>
    </div>
  );
}
