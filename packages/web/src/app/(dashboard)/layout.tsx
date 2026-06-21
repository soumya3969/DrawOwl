'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home, FolderOpen, Settings, Plus, Search, Bell, User,
  ChevronDown, Archive, Star, Trash2, Users, LogOut,
} from 'lucide-react';
import { clsx } from 'clsx';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

// Mock data - replace with real data from API
const mockWorkspaces = [
  { id: 'ws-1', name: 'Personal', slug: 'personal', plan: 'free' },
  { id: 'ws-2', name: 'Team', slug: 'team', plan: 'pro' },
];

const mockRecentBoards = [
  { id: 'b-1', title: 'Product Roadmap', workspaceId: 'ws-1', updatedAt: '2024-01-15', thumbnailUrl: null },
  { id: 'b-2', title: 'Sprint Planning', workspaceId: 'ws-2', updatedAt: '2024-01-14', thumbnailUrl: null },
  { id: 'b-3', title: 'Design System', workspaceId: 'ws-2', updatedAt: '2024-01-13', thumbnailUrl: null },
];

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState(mockWorkspaces[0]);
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <div className="h-screen w-screen flex bg-surface-950 text-white overflow-hidden">
      {/* Sidebar */}
      <aside
        className={clsx(
          'flex flex-col bg-surface-900 border-r border-surface-700 transition-all duration-200 shrink-0',
          sidebarCollapsed ? 'w-16' : 'w-60',
        )}
      >
        {/* Workspace Selector */}
        <div className="p-3 border-b border-surface-700">
          <div className="relative">
            <button
              onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface-800 transition-colors"
            >
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-xs font-bold shrink-0">
                {activeWorkspace.name.charAt(0)}
              </div>
              {!sidebarCollapsed && (
                <>
                  <span className="text-sm font-medium truncate flex-1 text-left">
                    {activeWorkspace.name}
                  </span>
                  <ChevronDown size={14} className="text-surface-500" />
                </>
              )}
            </button>

            {showWorkspaceMenu && !sidebarCollapsed && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-surface-800 rounded-lg border border-surface-700 shadow-xl z-50 py-1">
                {mockWorkspaces.map((ws) => (
                  <button
                    key={ws.id}
                    onClick={() => { setActiveWorkspace(ws); setShowWorkspaceMenu(false); }}
                    className={clsx(
                      'w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-surface-700 transition-colors',
                      activeWorkspace.id === ws.id && 'bg-surface-700',
                    )}
                  >
                    <div className="w-6 h-6 rounded bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-[10px] font-bold">
                      {ws.name.charAt(0)}
                    </div>
                    <span className="flex-1 text-left">{ws.name}</span>
                    <span className="text-[10px] text-surface-500 uppercase">{ws.plan}</span>
                  </button>
                ))}
                <div className="border-t border-surface-700 mt-1 pt-1">
                  <button className="w-full flex items-center gap-2 px-3 py-2 text-sm text-surface-400 hover:bg-surface-700 hover:text-white transition-colors">
                    <Plus size={14} />
                    <span>New Workspace</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          <SidebarLink
            href="/"
            icon={<Home size={18} />}
            label="Home"
            active={pathname === '/'}
            collapsed={sidebarCollapsed}
          />
          <SidebarLink
            href={`/workspace/${activeWorkspace.id}`}
            icon={<FolderOpen size={18} />}
            label="Boards"
            active={pathname?.includes('/workspace/')}
            collapsed={sidebarCollapsed}
          />
          <SidebarLink
            href="/starred"
            icon={<Star size={18} />}
            label="Starred"
            active={pathname === '/starred'}
            collapsed={sidebarCollapsed}
          />
          <SidebarLink
            href="/archived"
            icon={<Archive size={18} />}
            label="Archived"
            active={pathname === '/archived'}
            collapsed={sidebarCollapsed}
          />
          <SidebarLink
            href="/trash"
            icon={<Trash2 size={18} />}
            label="Trash"
            active={pathname === '/trash'}
            collapsed={sidebarCollapsed}
          />

          {!sidebarCollapsed && (
            <div className="pt-4 pb-2">
              <div className="flex items-center justify-between px-2">
                <span className="text-[10px] font-semibold text-surface-500 uppercase tracking-wider">
                  Recent
                </span>
              </div>
            </div>
          )}

          {!sidebarCollapsed && mockRecentBoards.slice(0, 3).map((board) => (
            <Link
              key={board.id}
              href={`/board/${board.id}`}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-surface-400 hover:bg-surface-800 hover:text-white transition-colors"
            >
              <div className="w-5 h-5 rounded bg-surface-700 flex items-center justify-center text-[10px] shrink-0">
                {board.title.charAt(0)}
              </div>
              <span className="truncate">{board.title}</span>
            </Link>
          ))}
        </nav>

        {/* Bottom actions */}
        <div className="p-2 border-t border-surface-700 space-y-1">
          <SidebarLink
            href="/settings"
            icon={<Settings size={18} />}
            label="Settings"
            active={pathname === '/settings'}
            collapsed={sidebarCollapsed}
          />
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-surface-400 hover:bg-surface-800 hover:text-white transition-colors"
          >
            <ChevronDown
              size={18}
              className={clsx(
                'transition-transform',
                sidebarCollapsed ? '-rotate-90' : 'rotate-0',
              )}
            />
            {!sidebarCollapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="h-12 bg-surface-900/50 border-b border-surface-700 flex items-center px-4 justify-between shrink-0">
          {/* Search */}
          <div className="relative w-80">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-500" />
            <input
              type="text"
              placeholder="Search boards, workspaces..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-surface-800 border border-surface-700 rounded-lg pl-9 pr-3 py-1.5 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <button className="p-2 rounded-lg hover:bg-surface-800 text-surface-400 hover:text-white transition-colors relative">
              <Bell size={18} />
              <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />
            </button>
            <div className="w-px h-6 bg-surface-700" />
            <button className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-surface-800 transition-colors">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-500 to-teal-600 flex items-center justify-center text-xs font-bold">
                U
              </div>
              <span className="text-sm">User</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  );
}

function SidebarLink({
  href, icon, label, active, collapsed,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
  collapsed: boolean;
}) {
  return (
    <Link
      href={href}
      className={clsx(
        'flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-colors',
        active
          ? 'bg-blue-600/20 text-blue-400'
          : 'text-surface-400 hover:bg-surface-800 hover:text-white',
        collapsed && 'justify-center',
      )}
      title={collapsed ? label : undefined}
    >
      {icon}
      {!collapsed && <span>{label}</span>}
    </Link>
  );
}
