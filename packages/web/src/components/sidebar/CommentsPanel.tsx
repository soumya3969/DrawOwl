// ============================================================
// DrawFlow Comments Panel
// Thread comments with reactions, resolve, and inline replies
// ============================================================

'use client';

import React, { useState, useCallback } from 'react';
import {
  MessageCircle, Send, Smile, Check, X, MoreHorizontal,
  ChevronDown, ChevronRight, Trash2, Edit3,
} from 'lucide-react';
import { clsx } from 'clsx';

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  createdBy: string;
  createdByName: string;
  isResolved: boolean;
  parentId: string | null;
  replies?: Comment[];
  reactions?: Array<{ emoji: string; count: number; users: string[] }>;
  position?: { x: number; y: number } | null;
}

interface CommentsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
  comments: Comment[];
  onAddComment: (content: string, parentId?: string) => void;
  onResolve: (commentId: string) => void;
  onDelete: (commentId: string) => void;
  onReact: (commentId: string, emoji: string) => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '🎉', '👀', '🔥'];

export function CommentsPanel({
  isOpen,
  onClose,
  boardId,
  comments,
  onAddComment,
  onResolve,
  onDelete,
  onReact,
}: CommentsPanelProps) {
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [showResolved, setShowResolved] = useState(false);
  const [expandedThreads, setExpandedThreads] = useState<Set<string>>(new Set());

  const handleSubmit = useCallback(() => {
    if (!newComment.trim()) return;
    onAddComment(newComment.trim());
    setNewComment('');
  }, [newComment, onAddComment]);

  const handleReply = useCallback((parentId: string) => {
    if (!replyContent.trim()) return;
    onAddComment(replyContent.trim(), parentId);
    setReplyContent('');
    setReplyingTo(null);
  }, [replyContent, onAddComment]);

  const toggleThread = (commentId: string) => {
    setExpandedThreads((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) {
        next.delete(commentId);
      } else {
        next.add(commentId);
      }
      return next;
    });
  };

  const unresolvedComments = comments.filter((c) => !c.isResolved);
  const resolvedComments = comments.filter((c) => c.isResolved);

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-0 bottom-0 w-80 bg-surface-900 border-l border-surface-700 flex flex-col z-40 shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-surface-700">
        <div className="flex items-center gap-2">
          <MessageCircle size={18} className="text-blue-400" />
          <h2 className="text-sm font-semibold text-white">Comments</h2>
          <span className="text-[10px] text-surface-500 bg-surface-800 px-1.5 py-0.5 rounded">
            {unresolvedComments.length}
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-surface-700 text-surface-400 hover:text-white transition-colors"
        >
          <X size={16} />
        </button>
      </div>

      {/* Comment list */}
      <div className="flex-1 overflow-y-auto">
        {unresolvedComments.length === 0 && resolvedComments.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-surface-500 px-6">
            <MessageCircle size={32} className="mb-3 opacity-50" />
            <p className="text-sm text-center">No comments yet</p>
            <p className="text-xs text-center mt-1">Add a comment to start a discussion</p>
          </div>
        )}

        <div className="p-3 space-y-2">
          {unresolvedComments.map((comment) => (
            <CommentThread
              key={comment.id}
              comment={comment}
              expanded={expandedThreads.has(comment.id)}
              replyingTo={replyingTo}
              replyContent={replyContent}
              onToggleThread={() => toggleThread(comment.id)}
              onReply={() => setReplyingTo(comment.id)}
              onCancelReply={() => setReplyingTo(null)}
              onReplyContentChange={setReplyContent}
              onSubmitReply={() => handleReply(comment.id)}
              onResolve={() => onResolve(comment.id)}
              onDelete={() => onDelete(comment.id)}
              onReact={(emoji) => onReact(comment.id, emoji)}
            />
          ))}

          {/* Resolved toggle */}
          {resolvedComments.length > 0 && (
            <button
              onClick={() => setShowResolved(!showResolved)}
              className="flex items-center gap-1.5 text-xs text-surface-500 hover:text-surface-300 transition-colors mt-2"
            >
              {showResolved ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              {resolvedComments.length} resolved
            </button>
          )}

          {showResolved && resolvedComments.map((comment) => (
            <CommentThread
              key={comment.id}
              comment={comment}
              expanded={expandedThreads.has(comment.id)}
              replyingTo={replyingTo}
              replyContent={replyContent}
              onToggleThread={() => toggleThread(comment.id)}
              onReply={() => setReplyingTo(comment.id)}
              onCancelReply={() => setReplyingTo(null)}
              onReplyContentChange={setReplyContent}
              onSubmitReply={() => handleReply(comment.id)}
              onResolve={() => onResolve(comment.id)}
              onDelete={() => onDelete(comment.id)}
              onReact={(emoji) => onReact(comment.id, emoji)}
            />
          ))}
        </div>
      </div>

      {/* New comment input */}
      <div className="p-3 border-t border-surface-700">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Add a comment..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            className="flex-1 bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={handleSubmit}
            disabled={!newComment.trim()}
            className="p-2 bg-blue-600 hover:bg-blue-700 disabled:bg-surface-700 disabled:text-surface-500 text-white rounded-lg transition-colors"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- Comment Thread Component ----

function CommentThread({
  comment,
  expanded,
  replyingTo,
  replyContent,
  onToggleThread,
  onReply,
  onCancelReply,
  onReplyContentChange,
  onSubmitReply,
  onResolve,
  onDelete,
  onReact,
}: {
  comment: Comment;
  expanded: boolean;
  replyingTo: string | null;
  replyContent: string;
  onToggleThread: () => void;
  onReply: () => void;
  onCancelReply: () => void;
  onReplyContentChange: (v: string) => void;
  onSubmitReply: () => void;
  onResolve: () => void;
  onDelete: () => void;
  onReact: (emoji: string) => void;
}) {
  const [showActions, setShowActions] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const replies = comment.replies || [];
  const hasReplies = replies.length > 0;

  return (
    <div className={clsx(
      'rounded-lg border transition-colors',
      comment.isResolved
        ? 'bg-surface-800/30 border-surface-700/50'
        : 'bg-surface-800 border-surface-700',
    )}>
      {/* Main comment */}
      <div className="p-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
              {comment.createdByName.charAt(0)}
            </div>
            <span className="text-xs font-medium text-white">{comment.createdByName}</span>
            <span className="text-[10px] text-surface-500">{comment.createdAt}</span>
          </div>
          <div className="relative">
            <button
              onClick={() => setShowActions(!showActions)}
              className="p-0.5 rounded hover:bg-surface-700 text-surface-500 hover:text-white transition-colors"
            >
              <MoreHorizontal size={14} />
            </button>
            {showActions && (
              <div className="absolute right-0 top-full mt-1 bg-surface-800 rounded-lg border border-surface-700 shadow-xl z-10 py-1 w-32">
                {!comment.isResolved && (
                  <button
                    onClick={() => { onResolve(); setShowActions(false); }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-surface-300 hover:bg-surface-700 hover:text-white"
                  >
                    <Check size={12} />
                    Resolve
                  </button>
                )}
                <button
                  onClick={() => { onDelete(); setShowActions(false); }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-400 hover:bg-surface-700"
                >
                  <Trash2 size={12} />
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>

        <p className={clsx(
          'text-sm mt-1.5',
          comment.isResolved ? 'text-surface-500 line-through' : 'text-surface-200',
        )}>
          {comment.content}
        </p>

        {/* Reactions */}
        {comment.reactions && comment.reactions.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {comment.reactions.map((reaction) => (
              <button
                key={reaction.emoji}
                onClick={() => onReact(reaction.emoji)}
                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-surface-700 hover:bg-surface-600 text-xs transition-colors"
              >
                <span>{reaction.emoji}</span>
                <span className="text-surface-400">{reaction.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 mt-2">
          <button
            onClick={() => setShowReactions(!showReactions)}
            className="flex items-center gap-1 text-[11px] text-surface-500 hover:text-white transition-colors"
          >
            <Smile size={12} />
            React
          </button>
          <button
            onClick={onReply}
            className="flex items-center gap-1 text-[11px] text-surface-500 hover:text-white transition-colors"
          >
            Reply
          </button>
          {hasReplies && (
            <button
              onClick={onToggleThread}
              className="flex items-center gap-1 text-[11px] text-surface-500 hover:text-white transition-colors ml-auto"
            >
              {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
            </button>
          )}
        </div>

        {/* Quick reactions */}
        {showReactions && (
          <div className="flex gap-1 mt-2">
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => { onReact(emoji); setShowReactions(false); }}
                className="w-7 h-7 rounded-full bg-surface-700 hover:bg-surface-600 flex items-center justify-center text-sm transition-colors"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Replies */}
      {expanded && hasReplies && (
        <div className="border-t border-surface-700/50 pl-6 pr-3 pb-2">
          {replies.map((reply) => (
            <div key={reply.id} className="py-2 border-b border-surface-700/30 last:border-0">
              <div className="flex items-center gap-1.5">
                <div className="w-5 h-5 rounded-full bg-surface-600 flex items-center justify-center text-[9px] font-bold text-white">
                  {reply.createdByName.charAt(0)}
                </div>
                <span className="text-[11px] font-medium text-white">{reply.createdByName}</span>
                <span className="text-[10px] text-surface-500">{reply.createdAt}</span>
              </div>
              <p className="text-xs text-surface-300 mt-0.5 ml-6">{reply.content}</p>
            </div>
          ))}
        </div>
      )}

      {/* Reply input */}
      {replyingTo === comment.id && (
        <div className="px-3 pb-3">
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Write a reply..."
              value={replyContent}
              onChange={(e) => onReplyContentChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onSubmitReply()}
              className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-surface-500 focus:outline-none focus:border-blue-500"
              autoFocus
            />
            <button
              onClick={onSubmitReply}
              disabled={!replyContent.trim()}
              className="p-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-surface-700 text-white rounded-lg transition-colors"
            >
              <Send size={12} />
            </button>
            <button
              onClick={onCancelReply}
              className="p-1.5 hover:bg-surface-700 text-surface-400 rounded-lg transition-colors"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
