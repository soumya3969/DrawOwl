# 🎨 DrawFlow – Production-Ready Collaborative Whiteboard

A scalable, SaaS-ready whiteboard platform inspired by Excalidraw, tldraw, and FigJam.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Frontend (Next.js)                   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐  │
│  │  Canvas   │ │ Toolbar  │ │ Sidebar  │ │ Properties│  │
│  │ (Konva)  │ │          │ │ (Layers) │ │   Panel   │  │
│  └──────────┘ └──────────┘ └──────────┘ └───────────┘  │
│                    Zustand + Yjs + Socket.IO             │
└──────────────────────┬──────────────────────────────────┘
                       │ REST + WebSocket
┌──────────────────────┴──────────────────────────────────┐
│                    Backend (NestJS)                      │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐  │
│  │   Auth   │ │  Boards  │ │ Collab   │ │  Files    │  │
│  │ (JWT)    │ │  (CRUD)  │ │ (WS)     │ │  (R2)     │  │
│  └──────────┘ └──────────┘ └──────────┘ └───────────┘  │
└──────────────────────┬──────────────────────────────────┘
                       │
┌──────────────────────┴──────────────────────────────────┐
│              PostgreSQL (Neon) + Cloudflare R2           │
└─────────────────────────────────────────────────────────┘
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS |
| State | Zustand, TanStack Query |
| Canvas | Konva.js, React-Konva |
| Realtime | Yjs CRDT, Socket.IO |
| Backend | NestJS, Socket.IO |
| Database | PostgreSQL (Neon) with JSONB |
| Auth | Auth.js, JWT, Google/GitHub OAuth |
| Storage | Cloudflare R2 |
| Deploy | Vercel (FE), Railway/Fly.io (BE) |
| Testing | Vitest, Playwright, Jest |

## Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL (or Neon account)
- Cloudflare R2 bucket

### Local Development

```bash
# Clone
git clone https://github.com/your-org/drawflow.git
cd drawflow

# Install dependencies
npm ci

# Set up environment
cp .env.example .env.local
# Edit .env.local with your credentials

# Run database migrations
npm run db:migrate

# Start development servers
npm run dev
```

### Docker

```bash
docker-compose up -d
```

## Project Structure

```
drawflow/
├── packages/
│   ├── shared/          # Shared types, constants, utilities
│   │   └── src/
│   │       ├── types/   # Canvas, Board, User, Workspace types
│   │       ├── constants/
│   │       └── utils/   # ID generation, geometry
│   ├── server/          # NestJS backend
│   │   └── src/
│   │       ├── modules/ # Auth, Users, Workspaces, Boards, etc.
│   │       ├── config/  # App config, data source
│   │       └── database/migrations/
│   └── web/             # Next.js frontend
│       └── src/
│           ├── app/     # Pages and layouts
│           ├── components/
│           │   ├── canvas/    # Canvas engine, shapes, overlays
│           │   ├── toolbar/
│           │   ├── sidebar/
│           │   ├── layers/
│           │   ├── properties/
│           │   └── collaboration/
│           ├── stores/  # Zustand stores
│           ├── hooks/   # Custom hooks
│           └── lib/     # Canvas utilities
├── infra/
│   └── docker/          # Deployment configs
├── .github/workflows/   # CI/CD
├── Dockerfile
└── docker-compose.yml
```

## Phase 1 Features (Canvas Engine)

- ✅ Infinite canvas with zoom/pan
- ✅ Grid system with dots/lines
- ✅ Drawing tools: Pencil, Pen, Marker, Highlighter, Eraser
- ✅ Shapes: Rectangle, Circle, Triangle, Diamond, Hexagon, Star, Line, Arrow
- ✅ Text system with rich formatting
- ✅ Layers panel (add, remove, hide, lock, reorder)
- ✅ Grouping / Ungrouping
- ✅ Undo / Redo with history
- ✅ Selection with multi-select
- ✅ Keyboard shortcuts
- ✅ Properties panel
- ✅ Alignment guides
- ✅ Zoom controls

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/signup | Register |
| POST | /api/auth/signin | Login |
| POST | /api/auth/refresh | Refresh token |
| GET | /api/auth/me | Get profile |
| POST | /api/workspaces | Create workspace |
| GET | /api/workspaces | List workspaces |
| POST | /api/boards | Create board |
| GET | /api/boards | List boards |
| GET | /api/boards/:id | Get board |
| PATCH | /api/boards/:id | Update board |
| DELETE | /api/boards/:id | Delete board |
| POST | /api/boards/:id/duplicate | Duplicate board |
| GET | /api/boards/:id/versions | Version history |
| POST | /api/boards/:id/collaborators | Add collaborator |

## Deployment

### Frontend → Vercel
```bash
npm i -g vercel
vercel --prod
```

### Backend → Railway
```bash
npm i -g @railway/cli
railway login
railway up
```

### Backend → Fly.io
```bash
fly launch
fly deploy
```

### Database → Neon
1. Create project at neon.tech
2. Copy connection string to `DATABASE_URL`
3. Run migrations: `npm run db:migrate`

## License

MIT
