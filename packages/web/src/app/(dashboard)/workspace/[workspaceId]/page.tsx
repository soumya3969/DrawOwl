'use client';

import React, { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Plus, Search, Grid3X3, List, Folder, FolderOpen,
  MoreHorizontal, Clock, Users, Star, Archive, Trash2,
  ChevronRight, ChevronDown, GripVertical, Settings,
} from 'lucide-react';
import { clsx } from 'clsx';

// Mock data - replace with API calls
const mockFolders = [
  { id: 'f-1', name: 'Product', parentId: null, boardCount: 3, color: '#3b82f6' },
  { id: 'f-2', name: 'Engineering', parentId: null, boardCount: 5, color: '#22c55e' },
  { id: 'f-3', name: 'Design', parentId: null, boardCount: 2, color: '#a855f7' },
  { id: 'f-4', name: 'Sprint 24', parentId: 'f-2', boardCount: 2, color: null },
];

const mockBoards = [
  { id: 'b1111111-1111-1111-1111-111111111111', title: 'Product Roadmap Q1', folderId: 'f-1', updatedAt: '2h ago', collaborators: 3, starred: true },
  { id: 'b2222222-2222-2222-2222-222222222222', title: 'User Research Findings', folderId: 'f-1', updatedAt: '1d ago', collaborators: 2, starred: false },
  { id: 'b3333333-3333-3333-3333-333333333333', title: 'API Architecture', folderId: 'f-2', updatedAt: '3h ago', collaborators: 5, starred: true },
  { id: 'b4444444-4444-4444-4444-444444444444', title: 'Design System v2', folderId: 'f-3', updatedAt: '5h ago', collaborators: 4, starred: false },
  { id: 'b5555555-5555-5555-5555-555555555555', title: 'Sprint Planning', folderId: 'f-4', updatedAt: '1h ago', collaborators: 6, starred: false },
  { id: 'b6666666-6666-6666-6666-666666666666', title: 'Quick Sketch', folderId: null, updatedAt: '30m ago', collaborators: 1, starred: false },
  { id: 'b7777777-7777-7777-7777-777777777777', title: 'Meeting Notes', folderId: null, updatedAt: '2d ago', collaborators: 2, starred: false },
];

type ViewMode = 'grid' | 'list';
type SortMode = 'recent' | 'name' | 'collaborators';

export default function WorkspacePage() {
  const params = useParams();
  const workspaceId = params.workspaceId as string;

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['f-1', 'f-2']));
  const [showNewBoardModal, setShowNewBoardModal] = useState(false);
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);

  // Filter boards by folder and search
  const filteredBoards = useMemo(() => {
    let boards = mockBoards;

    if (selectedFolderId !== null) {
      boards = boards.filter((b) => b.folderId === selectedFolderId);
    }

    if (searchQuery) {
      boards = boards.filter((b) =>
        b.title.toLowerCase().includes(searchQuery.toLowerCase()),
      );
    }

    switch (sortMode) {
      case 'name':
        boards.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'collaborators':
        boards.sort((a, b) => b.collaborators - a.collaborators);
        break;
      default:
        // recent - keep original order
        break;
    }

    return boards;
  }, [selectedFolderId, searchQuery, sortMode]);

  const toggleFolder = (folderId: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  const rootFolders = mockFolders.filter((f) => f.parentId === null);

  return (
    <div className="flex h-full">
      {/* Folder Sidebar */}
      <aside className="w-56 bg-surface-900/50 border-r border-surface-700 flex flex-col shrink-0">
        <div className="p-3 border-b border-surface-700">
          <button
            onClick={() => setSelectedFolderId(null)}
            className={clsx(
              'w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-colors',
              selectedFolderId === null
                ? 'bg-blue-600/20 text-blue-400'
                : 'text-surface-400 hover:bg-surface-800 hover:text-white',
            )}
          >
            <Grid3X3 size={16} />
            <span>All Boards</span>
            <span className="ml-auto text-xs text-surface-500">{mockBoards.length}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          <div className="flex items-center justify-between px-2 mb-1">
            <span className="text-[10px] font-semibold text-surface-500 uppercase tracking-wider">
              Folders
            </span>
            <button
              onClick={() => setShowNewFolderModal(true)}
              className="p-0.5 rounded hover:bg-surface-700 text-surface-500 hover:text-white transition-colors"
              title="New Folder"
            >
              <Plus size={12} />
            </button>
          </div>

          {rootFolders.map((folder) => (
            <FolderItem
              key={folder.id}
              folder={folder}
              allFolders={mockFolders}
              expandedFolders={expandedFolders}
              selectedFolderId={selectedFolderId}
              onToggle={toggleFolder}
              onSelect={setSelectedFolderId}
            />
          ))}
        </div>

        <div className="p-2 border-t border-surface-700">
          <Link
            href={`/workspace/${workspaceId}/settings`}
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-surface-400 hover:bg-surface-800 hover:text-white transition-colors"
          >
            <Settings size={16} />
            <span>Workspace Settings</span>
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-700">
          <div>
            <h1 className="text-xl font-semibold text-white">
              {selectedFolderId
                ? mockFolders.find((f) => f.id === selectedFolderId)?.name || 'Folder'
                : 'All Boards'}
            </h1>
            <p className="text-sm text-surface-500 mt-0.5">
              {filteredBoards.length} board{filteredBoards.length !== 1 ? 's' : ''}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-surface-500" />
              <input
                type="text"
                placeholder="Search boards..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-surface-800 border border-surface-700 rounded-lg pl-8 pr-3 py-1.5 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500 w-48"
              />
            </div>

            {/* Sort */}
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="bg-surface-800 border border-surface-700 rounded-lg px-2 py-1.5 text-sm text-surface-300 focus:outline-none focus:border-blue-500"
            >
              <option value="recent">Recent</option>
              <option value="name">Name</option>
              <option value="collaborators">Collaborators</option>
            </select>

            {/* View toggle */}
            <div className="flex bg-surface-800 rounded-lg border border-surface-700">
              <button
                onClick={() => setViewMode('grid')}
                className={clsx(
                  'p-1.5 rounded-l-lg transition-colors',
                  viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-surface-400 hover:text-white',
                )}
              >
                <Grid3X3 size={16} />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={clsx(
                  'p-1.5 rounded-r-lg transition-colors',
                  viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-surface-400 hover:text-white',
                )}
              >
                <List size={16} />
              </button>
            </div>

            {/* New board */}
            <button
              onClick={() => setShowNewBoardModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Plus size={16} />
              New Board
            </button>
          </div>
        </div>

        {/* Board Grid/List */}
        <div className="flex-1 overflow-y-auto p-6">
          {filteredBoards.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-surface-500">
              <FolderOpen size={48} className="mb-4 opacity-50" />
              <p className="text-lg font-medium">No boards found</p>
              <p className="text-sm mt-1">
                {searchQuery ? 'Try a different search term' : 'Create your first board to get started'}
              </p>
              {!searchQuery && (
                <button
                  onClick={() => setShowNewBoardModal(true)}
                  className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  <Plus size={16} />
                  New Board
                </button>
              )}
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {/* New board card */}
              <button
                onClick={() => setShowNewBoardModal(true)}
                className="aspect-video rounded-xl border-2 border-dashed border-surface-700 hover:border-blue-500 flex flex-col items-center justify-center gap-2 text-surface-500 hover:text-blue-400 transition-colors"
              >
                <Plus size={24} />
                <span className="text-sm font-medium">New Board</span>
              </button>

              {filteredBoards.map((board) => (
                <BoardCard key={board.id} board={board} />
              ))}
            </div>
          ) : (
            <div className="space-y-1">
              {/* Header */}
              <div className="grid grid-cols-12 gap-4 px-3 py-2 text-[10px] font-semibold text-surface-500 uppercase tracking-wider">
                <div className="col-span-5">Name</div>
                <div className="col-span-2">Folder</div>
                <div className="col-span-2">Updated</div>
                <div className="col-span-2">Collaborators</div>
                <div className="col-span-1"></div>
              </div>

              {filteredBoards.map((board) => (
                <BoardListItem key={board.id} board={board} folders={mockFolders} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* New Board Modal (simplified) */}
      {showNewBoardModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowNewBoardModal(false)}>
          <div className="bg-surface-800 rounded-xl border border-surface-700 p-6 w-96 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-white mb-4">Create New Board</h2>
            <input
              type="text"
              placeholder="Board title"
              className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500 mb-3"
              autoFocus
            />
            <select className="w-full bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-300 focus:outline-none focus:border-blue-500 mb-4">
              <option value="">No folder</option>
              {mockFolders.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowNewBoardModal(false)}
                className="px-3 py-1.5 text-sm text-surface-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => setShowNewBoardModal(false)}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Sub-components ----

function FolderItem({
  folder, allFolders, expandedFolders, selectedFolderId, onToggle, onSelect,
}: {
  folder: typeof mockFolders[0];
  allFolders: typeof mockFolders;
  expandedFolders: Set<string>;
  selectedFolderId: string | null;
  onToggle: (id: string) => void;
  onSelect: (id: string | null) => void;
}) {
  const isExpanded = expandedFolders.has(folder.id);
  const isSelected = selectedFolderId === folder.id;
  const children = allFolders.filter((f) => f.parentId === folder.id);

  return (
    <div>
      <div
        className={clsx(
          'flex items-center gap-1 px-2 py-1 rounded-lg text-sm cursor-pointer transition-colors group',
          isSelected
            ? 'bg-blue-600/20 text-blue-400'
            : 'text-surface-400 hover:bg-surface-800 hover:text-white',
        )}
        onClick={() => onSelect(folder.id)}
      >
        <button
          onClick={(e) => { e.stopPropagation(); onToggle(folder.id); }}
          className="p-0.5 shrink-0"
        >
          {children.length > 0 ? (
            isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />
          ) : (
            <span className="w-3" />
          )}
        </button>
        {isExpanded ? (
          <FolderOpen size={14} className="shrink-0" style={{ color: folder.color || undefined }} />
        ) : (
          <Folder size={14} className="shrink-0" style={{ color: folder.color || undefined }} />
        )}
        <span className="truncate flex-1">{folder.name}</span>
        <span className="text-[10px] text-surface-600">{folder.boardCount}</span>
      </div>

      {isExpanded && children.length > 0 && (
        <div className="ml-4 pl-2 border-l border-surface-700">
          {children.map((child) => (
            <FolderItem
              key={child.id}
              folder={child}
              allFolders={allFolders}
              expandedFolders={expandedFolders}
              selectedFolderId={selectedFolderId}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function BoardCard({ board }: { board: typeof mockBoards[0] }) {
  return (
    <Link
      href={`/board/${board.id}`}
      className="group aspect-video rounded-xl border border-surface-700 hover:border-blue-500 bg-surface-800 overflow-hidden transition-all hover:shadow-lg hover:shadow-blue-500/10"
    >
      {/* Thumbnail placeholder */}
      <div className="h-3/4 bg-gradient-to-br from-surface-700 to-surface-800 flex items-center justify-center relative">
        <div className="grid grid-cols-3 gap-1 opacity-30">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="w-6 h-4 rounded bg-surface-600" />
          ))}
        </div>
        {board.starred && (
          <Star size={14} className="absolute top-2 right-2 text-amber-400 fill-amber-400" />
        )}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
          <span className="text-white text-sm font-medium bg-black/50 px-3 py-1 rounded-lg">
            Open
          </span>
        </div>
      </div>

      {/* Info */}
      <div className="p-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-white truncate">{board.title}</h3>
          <button
            onClick={(e) => { e.preventDefault(); }}
            className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-surface-700 text-surface-400 hover:text-white transition-all"
          >
            <MoreHorizontal size={14} />
          </button>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[10px] text-surface-500 flex items-center gap-0.5">
            <Clock size={10} />
            {board.updatedAt}
          </span>
          <span className="text-[10px] text-surface-500 flex items-center gap-0.5">
            <Users size={10} />
            {board.collaborators}
          </span>
        </div>
      </div>
    </Link>
  );
}

function BoardListItem({ board, folders }: { board: typeof mockBoards[0]; folders: typeof mockFolders }) {
  const folder = folders.find((f) => f.id === board.folderId);

  return (
    <Link
      href={`/board/${board.id}`}
      className="grid grid-cols-12 gap-4 px-3 py-2.5 rounded-lg hover:bg-surface-800 transition-colors group"
    >
      <div className="col-span-5 flex items-center gap-2">
        <div className="w-8 h-6 rounded bg-surface-700 flex items-center justify-center text-[10px] text-surface-400 shrink-0">
          {board.title.charAt(0)}
        </div>
        <span className="text-sm text-white truncate">{board.title}</span>
        {board.starred && <Star size={12} className="text-amber-400 fill-amber-400 shrink-0" />}
      </div>
      <div className="col-span-2 flex items-center">
        {folder && (
          <span className="text-xs text-surface-400 flex items-center gap-1">
            <Folder size={12} style={{ color: folder.color || undefined }} />
            {folder.name}
          </span>
        )}
      </div>
      <div className="col-span-2 flex items-center">
        <span className="text-xs text-surface-500">{board.updatedAt}</span>
      </div>
      <div className="col-span-2 flex items-center">
        <div className="flex -space-x-1">
          {Array.from({ length: Math.min(board.collaborators, 3) }).map((_, i) => (
            <div
              key={i}
              className="w-5 h-5 rounded-full bg-surface-600 border border-surface-800 flex items-center justify-center text-[8px] text-surface-300"
            >
              {String.fromCharCode(65 + i)}
            </div>
          ))}
          {board.collaborators > 3 && (
            <div className="w-5 h-5 rounded-full bg-surface-700 border border-surface-800 flex items-center justify-center text-[8px] text-surface-400">
              +{board.collaborators - 3}
            </div>
          )}
        </div>
      </div>
      <div className="col-span-1 flex items-center justify-end">
        <button
          onClick={(e) => { e.preventDefault(); }}
          className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-surface-700 text-surface-400 hover:text-white transition-all"
        >
          <MoreHorizontal size={14} />
        </button>
      </div>
    </Link>
  );
}
