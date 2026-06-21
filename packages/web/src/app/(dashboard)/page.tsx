'use client';

import React from 'react';
import Link from 'next/link';
import {
  Plus, Clock, Star, TrendingUp, Users, ArrowRight,
  FolderOpen, Zap,
} from 'lucide-react';

const recentBoards = [
  { id: 'b-1', title: 'Product Roadmap Q1', updatedAt: '2 hours ago', workspace: 'Personal', collaborators: 3 },
  { id: 'b-2', title: 'API Architecture', updatedAt: '3 hours ago', workspace: 'Team', collaborators: 5 },
  { id: 'b-3', title: 'Design System v2', updatedAt: '5 hours ago', workspace: 'Team', collaborators: 4 },
  { id: 'b-4', title: 'Quick Sketch', updatedAt: 'Yesterday', workspace: 'Personal', collaborators: 1 },
  { id: 'b-5', title: 'Meeting Notes', updatedAt: '2 days ago', workspace: 'Team', collaborators: 2 },
  { id: 'b-6', title: 'User Flow Diagram', updatedAt: '3 days ago', workspace: 'Personal', collaborators: 2 },
];

const starredBoards = [
  { id: 'b-1', title: 'Product Roadmap Q1', workspace: 'Personal' },
  { id: 'b-7', title: 'Brand Guidelines', workspace: 'Team' },
  { id: 'b-8', title: 'Onboarding Flow', workspace: 'Team' },
];

export default function DashboardPage() {
  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Welcome */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Welcome back!</h1>
        <p className="text-surface-400 mt-1">Pick up where you left off or start something new.</p>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Link
          href="/workspace/personal"
          className="flex items-center gap-3 p-4 rounded-xl bg-gradient-to-br from-blue-600/20 to-blue-800/20 border border-blue-500/30 hover:border-blue-500/50 transition-colors group"
        >
          <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
            <Plus size={20} className="text-white" />
          </div>
          <div>
            <p className="text-sm font-medium text-white">New Board</p>
            <p className="text-xs text-surface-400">Start from scratch</p>
          </div>
        </Link>

        <button className="flex items-center gap-3 p-4 rounded-xl bg-surface-800 border border-surface-700 hover:border-surface-600 transition-colors">
          <div className="w-10 h-10 rounded-lg bg-purple-600/20 flex items-center justify-center">
            <FolderOpen size={20} className="text-purple-400" />
          </div>
          <div className="text-left">
            <p className="text-sm font-medium text-white">Browse Templates</p>
            <p className="text-xs text-surface-400">Start with a template</p>
          </div>
        </button>

        <button className="flex items-center gap-3 p-4 rounded-xl bg-surface-800 border border-surface-700 hover:border-surface-600 transition-colors">
          <div className="w-10 h-10 rounded-lg bg-green-600/20 flex items-center justify-center">
            <Zap size={20} className="text-green-400" />
          </div>
          <div className="text-left">
            <p className="text-sm font-medium text-white">Import</p>
            <p className="text-xs text-surface-400">From JSON, SVG, Excalidraw</p>
          </div>
        </button>

        <button className="flex items-center gap-3 p-4 rounded-xl bg-surface-800 border border-surface-700 hover:border-surface-600 transition-colors">
          <div className="w-10 h-10 rounded-lg bg-amber-600/20 flex items-center justify-center">
            <Users size={20} className="text-amber-400" />
          </div>
          <div className="text-left">
            <p className="text-sm font-medium text-white">Join Board</p>
            <p className="text-xs text-surface-400">With invite link</p>
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Boards */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Clock size={18} className="text-surface-500" />
              Recent Boards
            </h2>
            <Link
              href="/workspace/personal"
              className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors"
            >
              View all <ArrowRight size={14} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {recentBoards.map((board) => (
              <Link
                key={board.id}
                href={`/board/${board.id}`}
                className="flex items-center gap-3 p-3 rounded-xl bg-surface-800/50 border border-surface-700/50 hover:border-surface-600 hover:bg-surface-800 transition-all group"
              >
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-surface-700 to-surface-800 flex items-center justify-center text-sm font-medium text-surface-300 shrink-0">
                  {board.title.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate group-hover:text-blue-400 transition-colors">
                    {board.title}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-surface-500">{board.workspace}</span>
                    <span className="text-[10px] text-surface-600">•</span>
                    <span className="text-[10px] text-surface-500">{board.updatedAt}</span>
                  </div>
                </div>
                <div className="flex -space-x-1">
                  {Array.from({ length: Math.min(board.collaborators, 2) }).map((_, i) => (
                    <div
                      key={i}
                      className="w-5 h-5 rounded-full bg-surface-600 border border-surface-800 flex items-center justify-center text-[8px] text-surface-300"
                    >
                      {String.fromCharCode(65 + i)}
                    </div>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Starred */}
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-4">
              <Star size={18} className="text-amber-400" />
              Starred
            </h2>
            <div className="space-y-1">
              {starredBoards.map((board) => (
                <Link
                  key={board.id}
                  href={`/board/${board.id}`}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-surface-300 hover:bg-surface-800 hover:text-white transition-colors"
                >
                  <Star size={12} className="text-amber-400 fill-amber-400 shrink-0" />
                  <span className="truncate flex-1">{board.title}</span>
                  <span className="text-[10px] text-surface-600">{board.workspace}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Quick Stats */}
          <div className="p-4 rounded-xl bg-surface-800/50 border border-surface-700/50">
            <h3 className="text-sm font-medium text-white mb-3">This Week</h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-surface-400">Boards created</span>
                <span className="text-white font-medium">3</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-surface-400">Collaborators</span>
                <span className="text-white font-medium">8</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-surface-400">Hours collaborated</span>
                <span className="text-white font-medium">12.5</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
