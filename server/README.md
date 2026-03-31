# TaskFlow — Server

REST API + WebSocket backend for TaskFlow, built with Express 5 and TypeScript.

## Structure

```
server/
├── src/
│   ├── controllers/       # HTTP controllers
│   ├── db/
│   │   ├── scripts/       # DB initialization script (JS for Knex)
│   │   ├── seeds/         # Essential data (admin user)
│   │   ├── seeds-dev/     # Mock data for development
│   │   ├── create-db.ts   # Auto-create database if not exists
│   │   ├── index.ts       # Knex instance
│   │   └── knexfile.ts    # Knex configuration
│   ├── middleware/        # Auth, validation, upload, rate limiter
│   ├── routes/            # Express route definitions
│   ├── schemas/           # Zod validation schemas
│   ├── services/          # Business logic
│   ├── sockets/           # Socket.io configuration
│   ├── types/             # Shared TypeScript types
│   ├── app.ts             # Express configuration
│   └── index.ts           # Entry point (startup + schema check)
├── tsconfig.json
└── package.json
```

## API Endpoints

### Authentication (`/api/auth`)

| Method | Route       | Description                          |
| ------ | ----------- | ------------------------------------ |
| POST   | `/login`    | Log in                               |
| POST   | `/register` | Register (requires invitation token) |
| POST   | `/refresh`  | Refresh access token                 |
| POST   | `/logout`   | Log out                              |
| GET    | `/me`       | Get current user                     |
| POST   | `/invite`   | Invite user (ADMIN)                  |

### Users (`/api/users`)

| Method | Route               | Description             |
| ------ | ------------------- | ----------------------- |
| GET    | `/profile`          | Current user profile    |
| PUT    | `/profile`          | Update profile          |
| PUT    | `/profile/password` | Change password         |
| PUT    | `/profile/avatar`   | Upload avatar           |
| GET    | `/`                 | List users (ADMIN)      |
| PUT    | `/:id`              | Update user (ADMIN)     |
| DELETE | `/:id`              | Deactivate user (ADMIN) |

### Boards (`/api/boards`)

| Method | Route                  | Description           |
| ------ | ---------------------- | --------------------- |
| GET    | `/`                    | List boards           |
| GET    | `/:id`                 | Get board             |
| POST   | `/`                    | Create board (ADMIN)  |
| PUT    | `/:id`                 | Update board (ADMIN)  |
| DELETE | `/:id`                 | Archive board (ADMIN) |
| GET    | `/:id/members`         | List members          |
| POST   | `/:id/members`         | Add member (ADMIN)    |
| DELETE | `/:id/members/:userId` | Remove member (ADMIN) |

### Tasks (`/api/tasks`)

| Method | Route                  | Description                 |
| ------ | ---------------------- | --------------------------- |
| GET    | `/my-tasks`            | My assigned tasks           |
| GET    | `/board/:boardId`      | Board tasks                 |
| GET    | `/board/:boardId/list` | Paginated tasks             |
| POST   | `/board/:boardId`      | Create task                 |
| PUT    | `/:id`                 | Update task                 |
| PUT    | `/:id/move`            | Move task (column/position) |
| DELETE | `/:id`                 | Delete task                 |

### Applications (`/api/applications`)

### Companies (`/api/companies`)

### Machines (`/api/machines`)

### Export (`/api/export`)

### Administration (`/api/admin`)

### Notifications (`/api/notifications`)

## Features

- **Schema verification on startup**: Compares the actual database schema with the expected one and automatically adds missing columns/tables
- **Task statuses**: OPEN, IN_PROGRESS, IN_REVIEW, DONE, CANCELLED
- **Real-time notifications** via Socket.io
- **Emails** with multilingual templates (ES/EN)
- **Cron jobs**: Due date reminders (8:00 AM) and token cleanup (midnight)
- **Auditing**: Logging of all actions with IP and user
- **Rate limiting**: 200 req/15min (API), 20 req/15min (auth)

## Scripts

```bash
npm run dev          # Development with hot reload
npm start            # Production
npm run build        # Type check
npm run typecheck    # Type check
npm run db:create    # Create database if not exists
npm run db:migrate      # Create DB + run migrations
npm run db:seed         # Load essential data (admin)
npm run db:seed:dev     # Load mock data for testing
npm run db:migrate:rollback  # Rollback last migration
```
