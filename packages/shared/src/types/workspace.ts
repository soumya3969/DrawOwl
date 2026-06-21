// ============================================================
// DrawFlow Workspace & Collaboration Types
// ============================================================

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'guest';
export type WorkspacePlan = 'free' | 'pro' | 'team' | 'enterprise';
export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'expired';

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  plan: WorkspacePlan;
  settings: WorkspaceSettings;
  memberCount: number;
  boardCount: number;
  storageUsed: number;
  storageLimit: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface WorkspaceSettings {
  defaultBoardVisibility: 'private' | 'public';
  allowGuestAccess: boolean;
  requireApproval: boolean;
  customDomain: string | null;
  branding: {
    primaryColor: string;
    logoUrl: string | null;
    faviconUrl: string | null;
  };
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
  invitedBy: string | null;
}

export interface Folder {
  id: string;
  workspaceId: string;
  parentId: string | null;
  name: string;
  color: string | null;
  icon: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
}

export interface Collaborator {
  id: string;
  boardId: string;
  userId: string;
  role: 'owner' | 'editor' | 'viewer' | 'commenter';
  addedAt: string;
  addedBy: string;
}

export interface BoardInvite {
  id: string;
  boardId: string;
  email: string;
  role: 'editor' | 'viewer' | 'commenter';
  token: string;
  status: InviteStatus;
  message: string | null;
  expiresAt: string;
  createdAt: string;
  createdBy: string;
}

export interface CreateWorkspaceDto {
  name: string;
  description?: string;
  slug?: string;
}

export interface UpdateWorkspaceDto {
  name?: string;
  description?: string;
  logoUrl?: string | null;
  settings?: Partial<WorkspaceSettings>;
}

export interface CreateFolderDto {
  workspaceId: string;
  parentId?: string | null;
  name: string;
  color?: string;
  icon?: string;
}

export interface UpdateFolderDto {
  name?: string;
  parentId?: string | null;
  color?: string;
  icon?: string;
  sortOrder?: number;
}
