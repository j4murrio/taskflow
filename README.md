# TaskFlow

Jira-style project management application with Kanban boards, task management, applications, machines and companies.

## Architecture

```
taskflow/
├── client/          # Frontend React + TypeScript + Vite
├── server/          # Backend Express + TypeScript + PostgreSQL
├── .env.example     # Example environment variables
└── package.json     # Monorepo scripts
```

## Tech Stack

### Backend

- **Runtime**: Node.js with TypeScript (tsx)
- **Framework**: Express 5
- **Database**: PostgreSQL + Knex.js
- **Authentication**: JWT (access token 15min + refresh token 7d httpOnly cookie) + bcrypt
- **Validation**: Zod
- **Real-time**: Socket.io
- **Email**: Nodemailer with multilingual templates (ES/EN)
- **Cron**: node-cron (due date reminders, token cleanup)
- **Export**: ExcelJS

### Frontend

- **Framework**: React 18 + TypeScript
- **Bundler**: Vite 6
- **Styling**: TailwindCSS 3 + shadcn/ui (Radix primitives)
- **State**: Zustand 5 + TanStack React Query 5
- **Routing**: React Router v6
- **Internationalization**: react-i18next (ES/EN)
- **Drag & Drop**: @dnd-kit
- **Rich Text Editor**: @tiptap
- **Charts**: Recharts

## Prerequisites

- Node.js >= 18
- PostgreSQL >= 14 (running and accessible)

## Quick Start

```bash
# Clone the repository
git clone <repo-url> taskflow
cd taskflow

# Install dependencies
cd server && npm install
cd ../client && npm install

# Configure environment variables
cp .env.example server/.env
# Edit server/.env with your PostgreSQL credentials

# Initialize database (creates DB if needed) and load essential data
cd server
npm run db:migrate
npm run db:seed

# (Optional) Load mock data for testing
npm run db:seed:dev
```

For detailed setup instructions (local, production server, Docker), see [INSTALLATION.md](INSTALLATION.md).

## Environment Variables

See `.env.example` for the full list. Main variables:

| Variable      | Description         | Example                 |
| ------------- | ------------------- | ----------------------- |
| `DB_HOST`     | PostgreSQL host     | `localhost`             |
| `DB_PORT`     | PostgreSQL port     | `5432`                  |
| `DB_USER`     | PostgreSQL user     | `postgres`              |
| `DB_PASSWORD` | PostgreSQL password | `my-password`           |
| `DB_NAME`     | Database name       | `taskflow`              |
| `JWT_SECRET`  | JWT token secret    | `your-secret-key`       |
| `CLIENT_URL`  | Frontend URL        | `http://localhost:5173` |

## Development

```bash
# Terminal 1 — Backend
cd server
npm run dev

# Terminal 2 — Frontend
cd client
npm run dev
```

- Backend: `http://localhost:3000`
- Frontend: `http://localhost:5173`

## Database

### Schema

The database is managed with a single initialization script (`001_initial_schema.js`) that creates all tables from scratch:

- **companies** — Companies
- **users** — Users (with roles: ADMIN, MODULE_RESPONSIBLE, MEMBER, VIEWER)
- **boards** / **board_members** — Boards and members
- **columns** — Kanban columns (with closed state)
- **applications** — Applications per board with responsible user
- **tasks** — Tasks with priority (LOW/MEDIUM/HIGH/CRITICAL) and status (OPEN/IN_PROGRESS/IN_REVIEW/DONE/CANCELLED)
- **task_tags** / **task_images** / **task_comments** / **task_history** — Task metadata
- **machines** / **machine_documents** — Machines and documentation
- **notifications** / **email_templates** — Notification system
- **token_blacklist** / **invitations** / **audit_logs** — Security and auditing

### Integrity Check

On startup, the server automatically verifies the database structure. If it detects missing tables or columns, it applies corrections without data loss.

## Task Statuses

Tasks have a mandatory `status` field with the following values:

| Status        | Description          |
| ------------- | -------------------- |
| `OPEN`        | Open, pending start  |
| `IN_PROGRESS` | Actively in progress |
| `IN_REVIEW`   | Under review         |
| `DONE`        | Completed            |
| `CANCELLED`   | Cancelled            |

## Default Users

### Seed base (`db:seed`)

| User          | Email              | Password   | Role  |
| ------------- | ------------------ | ---------- | ----- |
| Administrador | admin@taskflow.com | Admin1234! | ADMIN |

### Seed desarrollo (`db:seed:dev`)

| User           | Email              | Password  | Role               | Company     |
| -------------- | ------------------ | --------- | ------------------ | ----------- |
| María García   | maria@taskflow.com | Test1234! | MODULE_RESPONSIBLE | ACME Corp   |
| Carlos López   | carlos@taskflow.com| Test1234! | MODULE_RESPONSIBLE | Global Tech |
| Ana Martínez   | ana@taskflow.com   | Test1234! | MEMBER             | ACME Corp   |
| Pedro Sánchez  | pedro@taskflow.com | Test1234! | MEMBER             | Global Tech |

## Available Scripts

### Server

| Script              | Description                                   |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | Start in dev mode with hot reload (tsx watch) |
| `npm start`         | Start in production (tsx)                     |
| `npm run build`     | TypeScript type check                         |
| `npm run db:create`  | Create database if it doesn't exist            |
| `npm run db:migrate`    | Create DB + run migrations                  |
| `npm run db:seed`    | Load essential data (admin company + user)     |
| `npm run db:seed:dev`| Load mock data for development/testing         |
| `npm run typecheck` | TypeScript type check                         |

### Client

| Script              | Description                              |
| ------------------- | ---------------------------------------- |
| `npm run dev`       | Start Vite in dev mode                   |
| `npm run build`     | Build for production (typecheck + build) |
| `npm run preview`   | Preview production build                 |
| `npm run typecheck` | TypeScript type check                    |

## License

Private — Internal use.
