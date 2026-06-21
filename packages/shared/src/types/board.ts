// ============================================================
// DrawFlow Board & Workspace Types
// ============================================================

export type BoardVisibility = 'private' | 'public' | 'password-protected' | 'organization';
export type BoardStatus = 'active' | 'archived' | 'deleted';

export interface BoardSettings {
  backgroundColor: string;
  gridEnabled: boolean;
  gridType: 'dots' | 'lines' | 'grid';
  gridSize: number;
  infiniteCanvas: boolean;
  darkMode: boolean;
  showRulers: boolean;
  showMiniMap: boolean;
  defaultTool: string;
}

export interface BoardContent {
  version: string;
  elements: unknown[];
  layers: unknown[];
  settings: BoardContentSettings;
}

export interface BoardContentSettings {
  backgroundColor: string;
  grid: {
    enabled: boolean;
    type: string;
    size: number;
    color: string;
    opacity: number;
  };
  zoom: number;
  scrollX: number;
  scrollY: number;
}

export interface Board {
  id: string;
  workspaceId: string;
  folderId: string | null;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  content: BoardContent;
  settings: BoardSettings;
  visibility: BoardVisibility;
  passwordHash: string | null;
  status: BoardStatus;
  version: number;
  lastEditedAt: string;
  lastEditedBy: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  archivedAt: string | null;
  deletedAt: string | null;
  tags: string[];
  metadata: Record<string, unknown>;
}

export interface BoardVersion {
  id: string;
  boardId: string;
  version: number;
  snapshot: BoardContent;
  summary: string;
  createdBy: string;
  createdAt: string;
}

export interface BoardSnapshot {
  id: string;
  boardId: string;
  name: string;
  description: string | null;
  snapshot: BoardContent;
  thumbnailUrl: string | null;
  createdBy: string;
  createdAt: string;
}

export interface CreateBoardDto {
  workspaceId: string;
  folderId?: string | null;
  title: string;
  description?: string;
  visibility?: BoardVisibility;
  settings?: Partial<BoardSettings>;
}

export interface UpdateBoardDto {
  title?: string;
  description?: string;
  folderId?: string | null;
  content?: BoardContent;
  settings?: Partial<BoardSettings>;
  visibility?: BoardVisibility;
  tags?: string[];
  status?: BoardStatus;
}
