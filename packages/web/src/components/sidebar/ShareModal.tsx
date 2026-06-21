'use client';

import React, { useState } from 'react';
import {
  X, Link, Copy, Globe, Lock, Users, Mail,
  Check, ChevronDown, Shield, Eye, Edit3, MessageCircle,
} from 'lucide-react';
import { clsx } from 'clsx';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
  boardTitle: string;
  currentVisibility: 'private' | 'public' | 'password-protected' | 'organization';
}

type VisibilityOption = {
  value: string;
  label: string;
  description: string;
  icon: React.ReactNode;
};

const visibilityOptions: VisibilityOption[] = [
  {
    value: 'private',
    label: 'Private',
    description: 'Only invited collaborators can access',
    icon: <Lock size={16} />,
  },
  {
    value: 'organization',
    label: 'Organization',
    description: 'Everyone in the workspace can access',
    icon: <Shield size={16} />,
  },
  {
    value: 'public',
    label: 'Public',
    description: 'Anyone with the link can view',
    icon: <Globe size={16} />,
  },
  {
    value: 'password-protected',
    label: 'Password Protected',
    description: 'Anyone with the link and password can view',
    icon: <Lock size={16} />,
  },
];

const roleOptions = [
  { value: 'owner', label: 'Owner', icon: <Shield size={14} />, description: 'Full access' },
  { value: 'editor', label: 'Editor', icon: <Edit3 size={14} />, description: 'Can edit' },
  { value: 'commenter', label: 'Commenter', icon: <MessageCircle size={14} />, description: 'Can comment' },
  { value: 'viewer', label: 'Viewer', icon: <Eye size={14} />, description: 'Can view' },
];

const mockCollaborators = [
  { id: 'u-1', name: 'You', email: 'you@example.com', role: 'owner', avatar: null },
  { id: 'u-2', name: 'Alice', email: 'alice@example.com', role: 'editor', avatar: null },
  { id: 'u-3', name: 'Bob', email: 'bob@example.com', role: 'viewer', avatar: null },
];

export function ShareModal({ isOpen, onClose, boardId, boardTitle, currentVisibility }: ShareModalProps) {
  const [visibility, setVisibility] = useState(currentVisibility);
  const [password, setPassword] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'share' | 'collaborators'>('share');

  if (!isOpen) return null;

  const shareLink = `${typeof window !== 'undefined' ? window.location.origin : ''}/board/${boardId}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInvite = () => {
    // TODO: Send invite via API
    console.log('Inviting:', inviteEmail, 'as', inviteRole);
    setInviteEmail('');
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-surface-800 rounded-xl border border-surface-700 w-[480px] max-h-[80vh] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-700">
          <div>
            <h2 className="text-lg font-semibold text-white">Share "{boardTitle}"</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-surface-700 text-surface-400 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-surface-700">
          <button
            onClick={() => setActiveTab('share')}
            className={clsx(
              'flex-1 px-4 py-2.5 text-sm font-medium transition-colors',
              activeTab === 'share'
                ? 'text-blue-400 border-b-2 border-blue-400'
                : 'text-surface-400 hover:text-white',
            )}
          >
            Share
          </button>
          <button
            onClick={() => setActiveTab('collaborators')}
            className={clsx(
              'flex-1 px-4 py-2.5 text-sm font-medium transition-colors',
              activeTab === 'collaborators'
                ? 'text-blue-400 border-b-2 border-blue-400'
                : 'text-surface-400 hover:text-white',
            )}
          >
            Collaborators ({mockCollaborators.length})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'share' ? (
            <div className="space-y-5">
              {/* Invite */}
              <div>
                <label className="text-sm font-medium text-white mb-2 block">Invite people</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Mail size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-surface-500" />
                    <input
                      type="email"
                      placeholder="Email address"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="relative">
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-2 text-sm text-surface-300 focus:outline-none focus:border-blue-500 appearance-none pr-8"
                    >
                      {roleOptions.filter((r) => r.value !== 'owner').map((role) => (
                        <option key={role.value} value={role.value}>{role.label}</option>
                      ))}
                    </select>
                    <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-surface-500 pointer-events-none" />
                  </div>
                  <button
                    onClick={handleInvite}
                    disabled={!inviteEmail}
                    className="px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-surface-700 disabled:text-surface-500 text-white text-sm font-medium rounded-lg transition-colors"
                  >
                    Invite
                  </button>
                </div>
              </div>

              {/* Link sharing */}
              <div>
                <label className="text-sm font-medium text-white mb-2 block">Link</label>
                <div className="flex gap-2">
                  <div className="flex-1 flex items-center gap-2 bg-surface-900 border border-surface-700 rounded-lg px-3 py-2">
                    <Link size={14} className="text-surface-500 shrink-0" />
                    <span className="text-sm text-surface-300 truncate">{shareLink}</span>
                  </div>
                  <button
                    onClick={handleCopyLink}
                    className={clsx(
                      'px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5',
                      copied
                        ? 'bg-green-600 text-white'
                        : 'bg-surface-700 hover:bg-surface-600 text-white',
                    )}
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>

              {/* Visibility */}
              <div>
                <label className="text-sm font-medium text-white mb-2 block">Access</label>
                <div className="space-y-1">
                  {visibilityOptions.map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setVisibility(option.value as any)}
                      className={clsx(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors',
                        visibility === option.value
                          ? 'bg-blue-600/20 border border-blue-500/50'
                          : 'hover:bg-surface-700 border border-transparent',
                      )}
                    >
                      <div className={clsx(
                        'shrink-0',
                        visibility === option.value ? 'text-blue-400' : 'text-surface-500',
                      )}>
                        {option.icon}
                      </div>
                      <div>
                        <p className={clsx(
                          'text-sm font-medium',
                          visibility === option.value ? 'text-blue-400' : 'text-white',
                        )}>
                          {option.label}
                        </p>
                        <p className="text-[11px] text-surface-500">{option.description}</p>
                      </div>
                      {visibility === option.value && (
                        <Check size={14} className="ml-auto text-blue-400 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Password (if password-protected) */}
              {visibility === 'password-protected' && (
                <div>
                  <label className="text-sm font-medium text-white mb-2 block">Password</label>
                  <input
                    type="text"
                    placeholder="Set a password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {mockCollaborators.map((collab) => (
                <div
                  key={collab.id}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-700/50 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-xs font-bold text-white shrink-0">
                    {collab.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white truncate">
                      {collab.name}
                      {collab.role === 'owner' && (
                        <span className="ml-1.5 text-[10px] text-amber-400 font-medium">Owner</span>
                      )}
                    </p>
                    <p className="text-[11px] text-surface-500 truncate">{collab.email}</p>
                  </div>
                  {collab.role !== 'owner' && (
                    <select
                      defaultValue={collab.role}
                      className="bg-surface-900 border border-surface-700 rounded px-1.5 py-1 text-xs text-surface-300 focus:outline-none"
                    >
                      {roleOptions.filter((r) => r.value !== 'owner').map((role) => (
                        <option key={role.value} value={role.value}>{role.label}</option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-surface-700 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
