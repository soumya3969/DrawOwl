## ✅ Phase 1 – Canvas Engine: COMPLETE

Here's everything that was built for **DrawOwl**:

### 📁 Project Structure (100+ files created)

**Monorepo** with 3 packages: `shared`, `server`, `web`

### 🗄️ Database Schema (PostgreSQL + JSONB)
- **12 tables**: users, auth_accounts, sessions, workspaces, workspace_members, folders, boards, board_versions, collaborators, board_invites, comments, comment_reactions, attachments, audit_logs
- **Complete migration** with indexes, foreign keys, constraints, triggers
- **JSONB support** for board content, settings, preferences
- **Auto-updated** `updated_at` triggers

### 🔧 Backend (NestJS)
- **Auth module**: JWT, signup, signin, refresh, OAuth-ready
- **Workspaces module**: CRUD, members, folders
- **Boards module**: Full CRUD, versioning, collaborators, permissions
- **Collaboration gateway**: Socket.IO with rooms, cursors, presence
- **Comments, Attachments, Audit modules**: Entity definitions
- **Swagger docs** at `/apidocs`
- **Security**: Helmet, rate limiting, validation pipes, RBAC guards

### 🎨 Frontend (Next.js 15 + React 19)
- **Canvas Engine** (Konva.js):
  - Infinite canvas with zoom/pan/wheel
  - Grid system (dots/lines)
  - **Drawing tools**: Pencil, Pen, Marker, Highlighter, Eraser
  - **Shapes**: Rectangle, Rounded Rectangle, Circle, Ellipse, Triangle, Diamond, Hexagon, Star, Line, Arrow, Connector
  - **Text system**: Rich text with formatting
  - **Layers panel**: Add/remove/hide/lock/reorder
  - **Grouping**: Group/ungroup/nested
  - **Undo/Redo**: 100-level history stack
  - **Selection**: Multi-select, box select, shift-click
  - **Alignment guides**: Smart snapping
  - **Properties panel**: Color, stroke, opacity, fill, font
  - **Toolbar**: All tools with icons and shortcuts
  - **Keyboard shortcuts**: 20+ shortcuts (V, H, P, R, O, T, etc.)
  - **Remote cursors**: Collaboration overlay
  - **Zoom indicator**: Bottom-right display

### 🧪 Tests
- **Backend**: Auth service unit tests, Boards service unit tests
- **Frontend**: Canvas store comprehensive tests (50+ test cases)
- **E2E config**: Playwright + Vitest setup

### 🚀 Deployment
- **Dockerfile**: Multi-stage build (shared → server → web)
- **Docker Compose**: PostgreSQL + Server + Web
- **Railway config**: `railway.toml`
- **Fly.io config**: `fly.toml`
- **GitHub Actions**: CI/CD pipeline with lint, test, build, deploy
- **Environment**: .env.example with all variables

### 📊 Architecture Diagram

```
┌─────────────────────────────────────────────────┐
│  Next.js 15 + React 19 + Tailwind + Zustand    │
│  ┌─────────┐ ┌────────┐ ┌──────┐ ┌──────────┐ │
│  │ Konva   │ │Toolbar │ │Layers│ │Properties│ │
│  │ Canvas  │ │        │ │Panel │ │  Panel   │ │
│  └─────────┘ └────────┘ └──────┘ └──────────┘ │
└──────────────────────┬──────────────────────────┘
                       │ REST + WebSocket
┌──────────────────────┴──────────────────────────┐
│  NestJS + Socket.IO + TypeORM + Swagger          │
│  ┌──────┐ ┌────────┐ ┌────────┐ ┌────────────┐ │
│  │ Auth │ │Boards  │ │Collab  │ │ Workspaces │ │
│  │ JWT  │ │ CRUD   │ │ WS     │ │  Folders   │ │
│  └──────┘ └────────┘ └────────┘ └────────────┘ │
└──────────────────────┬──────────────────────────┘
                       │
┌──────────────────────┴──────────────────────────┐
│  Neon PostgreSQL (JSONB) + Cloudflare R2        │
└─────────────────────────────────────────────────┘
```
---

## ✅ Phase 2 – Real-time Collaboration: COMPLETE

Here's everything that was built for **DrawFlow Phase 2**:

### 🔄 Yjs CRDT Integration

**`yjs-doc-manager.ts`** – Core Yjs document management:
- `createBoardDoc()` – Creates typed Yjs documents with `elements` (Y.Map), `layers` (Y.Array), `metadata` (Y.Map)
- `setElement()` / `removeElement()` / `getAllElements()` – Element CRUD with nested Y.Map for styles
- `setLayer()` / `getAllLayers()` – Layer management
- `getSyncUpdate()` / `applyUpdate()` – Binary sync protocol
- `getStateVector()` / `getMissingChanges()` – Efficient delta sync for late joiners
- `observeElements()` / `observeLayers()` – Deep observation with cleanup
- `encodeAwarenessState()` / `decodeAwarenessState()` – Awareness serialization

### 🌐 Socket.IO Yjs Provider

**`socketio-provider.ts`** – Custom Yjs provider over Socket.IO:
- Implements full Yjs sync protocol: `sync-step-1` → `sync-step-2` → `update`
- **Auto-reconnection** with exponential backoff (up to 10 attempts)
- **Connection status tracking**: disconnected → connecting → connected → synced → error
- **Awareness broadcasting**: cursor, selection, tool, viewport
- **Origin-tagged updates** to prevent echo loops
- **Manual sync** trigger for late joiners

### 🔗 Yjs ↔ Zustand Binding

**`useYjsBinding.ts`** – Bidirectional sync hook:
- Yjs doc changes → Zustand store (via `observeElements` / `observeLayers`)
- Zustand store changes → Yjs doc (via `subscribe` with selector)
- **Origin tagging** prevents infinite update loops
- **Initial sync** loads Yjs state when connection establishes

### 👥 Awareness System

**`collaboration-context.tsx`** – React context provider:
- `CollaborationProvider` wraps the board with Yjs doc + Socket.IO provider
- `useCollaboration()` hook for accessing collaboration state
- Tracks online users, connection status, awareness states
- Provides `setLocalCursor`, `setLocalSelection`, `setLocalTool`, `setLocalViewport`

**`LiveCursors.tsx`** – Canvas overlay for remote cursors:
- Renders colored cursor arrows with user names
- Shows remote selection highlights with dashed outlines
- Filters stale cursors (inactive >30 seconds)

**`UserPresence.tsx`** – UI components:
- `UserPresenceBar` – Header bar showing connection status + online user avatars
- `UserPresenceList` – Detailed list of online users
- `ConnectionStatusBar` – Bottom banner for connection issues with retry button

### 🖥️ Server-Side Collaboration Gateway

**collaboration.gateway.ts** (rewritten) – Full Yjs + Socket.IO gateway:
- **Yjs sync protocol**: `yjs:sync-step-1`, `yjs:sync-step-2`, `yjs:update`, `yjs:full-sync`
- **Per-board room state**: Stores latest Yjs state for late joiners
- **Awareness management**: Cursor, selection, tool, viewport tracking
- **Board persistence**: `board:save` event saves to PostgreSQL
- **Stale room cleanup**: Automatic cleanup of empty rooms after 30 minutes
- **Public API**: `getBoardUsers()`, `getBoardUserCount()`, `broadcastToBoard()`

### 💾 Offline Support

**`offline-storage.ts`** – IndexedDB-based offline storage:
- **Boards store**: Cache board content locally
- **Pending changes queue**: Track unsynced changes for replay on reconnect
- **Assets store**: Cache uploaded files
- **Storage management**: Usage tracking, cleanup

**`useOfflineSync.ts`** – Offline sync hook:
- Auto-save to IndexedDB every 5 seconds when offline
- Load from local storage on mount
- Detect online/offline transitions
- Sync pending changes on reconnect
- Save on `beforeunload`

### 🧪 Tests

- **`yjs-doc-manager.test.ts`** – 15+ tests covering element CRUD, layer ops, sync protocol, concurrent edit conflict resolution, awareness encoding
- **`collaboration.gateway.spec.ts`** – Gateway tests for room management, Yjs sync, awareness, error handling

### 📊 Phase 2 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Browser A                    Browser B                     │
│  ┌──────────┐                ┌──────────┐                  │
│  │ Zustand  │◄──────────────►│ Zustand  │                  │
│  │  Store   │   Yjs Binding  │  Store   │                  │
│  └────┬─────┘                └────┬─────┘                  │
│       │                           │                        │
│  ┌────▼─────┐                ┌────▼─────┐                  │
│  │  Yjs Doc │◄──────────────►│  Yjs Doc │                  │
│  └────┬─────┘   Yjs Sync     └────┬─────┘                  │
│       │                           │                        │
│  ┌────▼───────────────────────────▼─────┐                  │
│  │     Socket.IO Yjs Provider           │                  │
│  │  (sync-step-1/2, update, awareness)  │                  │
│  └────────────────┬─────────────────────┘                  │
│                   │                                         │
└───────────────────┼─────────────────────────────────────────┘
                    │ WebSocket
┌───────────────────┼─────────────────────────────────────────┐
│  NestJS Server    │                                         │
│  ┌────────────────▼─────────────────────────────────────┐   │
│  │  Collaboration Gateway                               │   │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐  │   │
│  │  │ Yjs Sync │ │Awareness │ │ Presence │ │ Board  │  │   │
│  │  │ Protocol │ │ Broadcast│ │ Tracking │ │ Save   │  │   │
│  │  └──────────┘ └──────────┘ └──────────┘ └────────┘  │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```
---

## ✅ Phase 3 – Boards & Workspace Management: COMPLETE

### 🔧 Backend Enhancements

**Workspaces Service** (workspaces.service.ts – fully rewritten):
- **Workspace CRUD**: Create, read, update, delete with slug generation, settings management
- **Member Management**: Invite, update roles, remove members, leave workspace
  - Role hierarchy: owner → admin → member → guest
  - Protection against removing last owner
- **Folder CRUD**: Create, update, delete, move with tree structure
  - Nested folder support with cycle detection
  - Auto-reparenting of boards and child folders on delete
- **Board operations**: Move boards between folders, transfer between workspaces
- **Search**: Full-text search across board titles, descriptions, tags
- **Pagination**: Configurable page/limit with sorting (title, recent, collaborators)
- **Stats**: Board count, member count, storage usage, recent boards

**Boards Service** (enhanced with new methods):
- **Sharing & Visibility**: `updateVisibility()`, `verifyBoardAccess()`, `getPublicBoard()`
  - Supports: private, public, password-protected, organization
- **Archive/Unarchive**: `archive()`, `unarchive()`, `getArchivedBoards()`
- **Deep Duplicate**: `duplicateDeep()` – copies board with full content
- **Search**: `searchBoards()` – full-text search
- **Thumbnail**: `updateThumbnail()`

**New DTOs**:
- `UpdateWorkspaceDto`, `CreateFolderDto`, `UpdateFolderDto`
- `InviteMemberDto`, `UpdateMemberRoleDto`, `UpdateVisibilityDto`

**API Endpoints Added** (20+ new endpoints):
- `GET/PATCH/DELETE /workspaces/:id` – enhanced workspace management
- `GET /workspaces/:id/stats` – workspace statistics
- `GET/POST /workspaces/:id/members` – member management
- `PATCH/DELETE /workspaces/:id/members/:memberId` – role update, removal
- `POST /workspaces/:id/leave` – leave workspace
- `GET/POST /workspaces/:id/folders` – folder CRUD
- `GET /workspaces/:id/folders/tree` – folder tree
- `PATCH/DELETE /workspaces/:id/folders/:folderId` – folder update/delete
- `POST /workspaces/:id/folders/:folderId/move` – move folder
- `GET /workspaces/:id/boards` – paginated board listing with search
- `POST /workspaces/:id/boards/:boardId/move` – move board to folder
- `POST /workspaces/:id/boards/:boardId/transfer` – transfer to another workspace
- `POST /boards/:id/duplicate-deep` – deep duplicate
- `POST /boards/:id/archive` / `unarchive` – archive management
- `GET /boards/archived/list` – list archived boards
- `PATCH /boards/:id/visibility` – update visibility
- `GET /boards/:id/public` – public board access
- `GET/DELETE /boards/:id/collaborators` – collaborator management
- `PATCH /boards/:id/thumbnail` – thumbnail update
- `GET /boards/search` – search boards

### 🎨 Frontend Pages & Components

**Dashboard Layout** (`(dashboard)/layout.tsx`):
- Collapsible sidebar with workspace selector
- Navigation: Home, Boards, Starred, Archived, Trash
- Recent boards list
- Global search bar
- User profile + notifications
- Workspace switcher dropdown

**Home Page** (`(dashboard)/page.tsx`):
- Welcome section with quick actions (New Board, Templates, Import, Join)
- Recent boards grid with workspace info and collaborator avatars
- Starred boards sidebar
- Weekly stats (boards created, collaborators, hours)

**Workspace Page** (`workspace/[workspaceId]/page.tsx`):
- Folder tree sidebar with expand/collapse, nested folders
- Board grid view with thumbnails, star indicators, collaborator counts
- List view with sortable columns
- Search within workspace
- Sort by: Recent, Name, Collaborators
- View toggle: Grid / List
- New Board modal with folder selection
- New Folder creation
- Empty state with CTA

**Share Modal** (`ShareModal.tsx`):
- Tabbed interface: Share / Collaborators
- Invite by email with role selection
- Copy share link button
- Visibility selector (Private, Organization, Public, Password Protected)
- Password input for password-protected boards
- Collaborator list with role management

### 🧪 Tests

- **Workspaces Service Tests**: 10+ tests covering workspace CRUD, member management, folder operations, edge cases (duplicate slug, last owner protection, existing member)
- **Collaboration Gateway Tests**: Existing tests cover Yjs sync, awareness, board save

### 📊 Phase 3 API Summary

| Method | Path | Description |
|--------|------|-------------|
| GET | /workspaces | List user workspaces |
| POST | /workspaces | Create workspace |
| GET | /workspaces/:id/stats | Workspace statistics |
| GET/POST | /workspaces/:id/members | List/invite members |
| PATCH | /workspaces/:id/members/:id/role | Update member role |
| POST | /workspaces/:id/leave | Leave workspace |
| GET/POST | /workspaces/:id/folders | List/create folders |
| GET | /workspaces/:id/folders/tree | Folder tree |
| GET | /workspaces/:id/boards | Paginated board list |
| POST | /boards/:id/duplicate-deep | Deep duplicate |
| POST | /boards/:id/archive | Archive board |
| PATCH | /boards/:id/visibility | Update visibility |
| GET | /boards/search | Search boards |

---

## ✅ Phase 4 – File & Document Support: COMPLETE

### ☁️ Cloudflare R2 Storage Service

**`storage.service.ts`** – Complete R2 integration:
- **Signed URL generation** for direct browser-to-R2 uploads/downloads
- **File operations**: upload, download, delete, copy, exists check, metadata
- **File validation**: MIME type checking, size limits per category (10MB images, 50MB docs, 100MB media)
- **Supported formats**: PNG, JPG, JPEG, SVG, WEBP, GIF, PDF, DOCX, XLSX, PPTX, MP4, MP3
- **Board file management**: `deleteBoardFiles()`, `duplicateBoardFiles()` with key mapping
- **File key organization**: `boards/{boardId}/{category}/{uuid}/{filename}`
- **Public URL generation** with custom domain support

### 📎 Attachments Service & Controller

**`attachments.service.ts`** – Full attachment lifecycle:
- **Signed URL upload flow**: `getSignedUploadUrl()` → client uploads → `confirmUpload()`
- **Direct upload** endpoint for smaller files
- **CRUD operations**: create, find, findOne, delete with access control
- **Download URLs**: `getAttachmentWithDownloadUrl()` with signed download links
- **Board-level operations**: `getBoardAttachments()`, `getBoardStorageUsage()`, `deleteBoardAttachments()`
- **Element-level operations**: `getElementAttachments()` for canvas element file associations
- **Storage tracking**: Automatic board storage usage calculation by file type
- **Duplicate support**: `duplicateBoardAttachments()` copies files in R2 with new keys

**`attachments.controller.ts`** – REST API:
- `POST /attachments/upload-url` – Get signed upload URL
- `POST /attachments/confirm-upload` – Confirm R2 upload
- `POST /attachments/upload` – Direct file upload
- `GET /attachments` – List with pagination, filtering by board/element/type
- `GET /attachments/:id/download` – Get signed download URL
- `DELETE /attachments/:id` – Delete file + R2 object
- `GET /attachments/board/:boardId` – Board attachments
- `GET /attachments/board/:boardId/storage` – Storage usage stats
- `GET /attachments/element/:elementId` – Element attachments

### 🎨 Frontend File Upload

**`useFileUpload.ts`** – Upload hook:
- 3-step upload: request signed URL → upload to R2 → confirm
- Progress tracking via XMLHttpRequest
- Multi-file upload support
- File validation (type + size)
- Error handling with retry capability

**`FileUploader.tsx`** – Drag-and-drop component:
- `react-dropzone` integration with visual feedback
- Image preview thumbnails
- Upload progress bars per file
- File type icons (image, video, audio, document)
- Retry failed uploads
- Compact mode for inline use
- File list with remove/retry actions

### 📤 Export System

**`export-engine.ts`** – Multi-format export:
- **PNG/JPG/WEBP**: `exportToDataURL()` via Konva's `toDataURL()` with quality, scale, transparency
- **SVG**: `exportToSVG()` – Custom SVG generation from canvas elements (rect, circle, ellipse, text, path, line)
- **JSON**: `exportToJSON()` – DrawFlow-native format with metadata
- **PDF**: `exportToPDF()` – Browser print-based PDF generation
- **Options**: quality, scale (1x-4x), transparent background, selected-only, crop-to-content, custom background color
- **Download helper**: `downloadFile()` handles data URLs, strings, and blobs

**`ExportModal.tsx`** – Export UI:
- Format selector (PNG, JPG, SVG, WEBP, PDF, JSON) with icons
- Quality slider (10-100%)
- Scale selector (1x, 2x, 3x, 4x)
- Transparency toggle (PNG/WEBP)
- Background color picker
- Selected-only and crop-to-content checkboxes
- Error display

### 📥 Import System

**`import-engine.ts`** – Multi-format import:
- **JSON**: `importFromJSON()` – Native DrawFlow format with position offset
- **SVG**: `importFromSVG()` – Parses rect, circle, ellipse, text, path elements into canvas elements
- **Excalidraw**: `importFromExcalidraw()` – Converts Excalidraw elements (rectangle, diamond, ellipse, text, freedraw, line, arrow)
- **Auto-detection**: `detectImportFormat()` from file extension and MIME type
- **Position offset**: Places imported content at specified position

### 🔗 Embed System

**`EmbedModal.tsx`** – Content embedding:
- **Supported platforms**: YouTube, Loom, Figma, Google Docs, Google Sheets, Notion
- **URL detection**: Automatic provider detection from URL patterns
- **Embed URL generation**: Platform-specific embed URLs (e.g., YouTube `embed/` format)
- **Thumbnail extraction**: YouTube thumbnail auto-detection
- **Custom title**: Optional title override
- **Generic iframe**: Fallback for any embeddable URL

### 🧪 Tests

- **Attachments Service Tests**: 7+ tests covering signed URLs, CRUD, delete permissions, storage calculation
- **Export Engine Tests**: 10+ tests covering SVG export (rect, circle, text, background), JSON export (filtering, metadata), download helper

### 📊 Phase 4 API Summary

| Method | Path | Description |
|--------|------|-------------|
| POST | /attachments/upload-url | Get signed R2 upload URL |
| POST | /attachments/confirm-upload | Confirm R2 upload |
| POST | /attachments/upload | Direct file upload |
| GET | /attachments | List with filters |
| GET | /attachments/:id/download | Get signed download URL |
| DELETE | /attachments/:id | Delete attachment |
| GET | /attachments/board/:boardId | Board attachments |
| GET | /attachments/board/:boardId/storage | Storage usage |
| GET | /attachments/element/:elementId | Element attachments |

---

## ✅ Phase 5 – Sharing & Version History: COMPLETE

### 💬 Comments System

**`comments.service.ts`** – Full comment management:
- **Threaded comments**: Create, reply, edit, delete with nested tree structure
- **Resolve/Unresolve**: Mark comments as resolved with resolver tracking
- **Reactions**: Add/remove emoji reactions with count aggregation
- **Access control**: Board-level access verification, author-only edit, owner/author delete
- **Tree building**: `buildCommentTree()` recursively assembles parent-child relationships
- **Cascade delete**: `deleteReplies()` removes all child comments recursively
- **Stats**: `getBoardCommentStats()` returns total/resolved/unresolved counts

**`comments.controller.ts`** – REST API:
- `POST /comments` – Create comment/reply
- `GET /comments/board/:boardId` – Get threaded comments for board
- `GET /comments/element/:elementId` – Get comments for specific element
- `PATCH /comments/:id` – Edit comment
- `DELETE /comments/:id` – Delete comment + replies
- `POST /comments/:id/resolve` / `unresolve` – Resolve management
- `POST /comments/:id/reactions` – Add reaction
- `DELETE /comments/:id/reactions/:emoji` – Remove reaction
- `GET /comments/:id/reactions` – Get reaction summary
- `GET /comments/board/:boardId/stats` – Comment statistics

**`CommentsPanel.tsx`** – Slide-out panel:
- Threaded comment display with expand/collapse
- Inline reply input
- Quick reaction picker (👍 ❤️ 😂 🎉 👀 🔥)
- Resolve/delete actions with permission checks
- Resolved comments section with toggle
- Real-time comment count badge
- User avatars with initials

### 📜 Version History

**`versions.service.ts`** – Complete version management:
- **Create snapshots**: `create()` saves board content as JSONB snapshot with version number
- **Auto-save**: `autoSave()` creates/updates auto-save versions (5-minute dedup window)
- **Restore**: `restore()` reverts board to any previous version (saves current state first)
- **Compare**: `compare()` diffs two versions (added/removed/modified elements)
- **Cleanup**: `cleanup()` keeps last N versions, `cleanupOld()` removes versions older than N days
- **Query**: `findByBoard()` with pagination, `getByVersionNumber()` for specific version

**`VersionHistory.tsx`** – Timeline UI:
- Visual timeline with dots and connecting lines
- Current version indicator
- Version list with summary, author, timestamp
- Preview and restore actions per version
- Compare mode: select two versions to diff
- Restore confirmation dialog

### 📋 Audit Logging

**`audit.service.ts`** – Comprehensive activity tracking:
- **Log entries**: `log()` records any action with user, entity, old/new values, IP, user agent
- **Query**: `query()` with filters (workspace, board, user, action, entity type, date range, pagination)
- **Activity feeds**: `getBoardActivity()`, `getWorkspaceActivity()`, `getUserActivity()`
- **Cleanup**: `cleanup()` removes entries older than N days (default 90)

**`audit.controller.ts`** – REST API:
- `GET /audit` – Query logs with filters
- `GET /audit/board/:boardId` – Board activity feed
- `GET /audit/workspace/:workspaceId` – Workspace activity feed
- `GET /audit/user/:userId` – User activity feed

### 🔗 Enhanced Sharing (from Phase 3+4)

The sharing system now includes:
- **Visibility levels**: private, organization, public, password-protected
- **Password protection**: `updateVisibility()` with bcrypt password hashing
- **Public board access**: `getPublicBoard()` for unauthenticated access
- **Board invites**: `addCollaborator()` with role assignment (owner/editor/viewer/commenter)
- **Share modal**: Link copying, visibility selector, collaborator management
- **Signed URLs**: R2 file access with time-limited signed download URLs

### 🧪 Tests

- **Comments Service Tests**: 7+ tests covering create, reply, update permissions, resolve/unresolve, stats
- **Versions Service Tests**: 6+ tests covering create, restore, compare, auto-save, permissions

### 📊 Phase 5 API Summary

| Method | Path | Description |
|--------|------|-------------|
| POST | /comments | Create comment/reply |
| GET | /comments/board/:boardId | Threaded comments |
| PATCH | /comments/:id | Edit comment |
| DELETE | /comments/:id | Delete + replies |
| POST | /comments/:id/resolve | Resolve comment |
| POST | /comments/:id/reactions | Add reaction |
| GET | /audit | Query audit logs |
| GET | /audit/board/:boardId | Board activity |

**All 5 phases of DrawOwl are now complete!** The platform includes:

- ✅ **Phase 1**: Canvas engine with infinite canvas, drawing tools, shapes, text, layers, grouping, undo/redo
- ✅ **Phase 2**: Real-time collaboration with Yjs CRDT, Socket.IO, awareness, offline support
- ✅ **Phase 3**: Workspace/board/folder management, member roles, search, pagination
- ✅ **Phase 4**: File upload (R2), export (PNG/JPG/SVG/PDF/JSON), import (JSON/SVG/Excalidraw), embeds
- ✅ **Phase 5**: Version history, comments with threads/reactions, audit logging, enhanced sharing
