# TaskFlow — Client

Frontend SPA for TaskFlow, built with React 18, TypeScript and Vite.

## Structure

```
client/
├── src/
│   ├── api/              # HTTP client (Axios) with auto-refresh
│   ├── assets/           # Static assets (logo.png)
│   ├── components/
│   │   ├── layout/       # Layout, Sidebar, Header
│   │   └── ui/           # shadcn/ui components (Button, Card, Dialog, etc.)
│   ├── features/
│   │   ├── boards/       # KanbanColumn, TaskCard
│   │   └── tasks/        # CreateTaskDialog, TaskDialog, TaskListView
│   ├── hooks/            # useAuth, useSocket
│   ├── i18n/             # Translations ES/EN
│   ├── lib/              # Utilities (cn)
│   ├── pages/            # Application pages
│   ├── store/            # Zustand stores (auth, board, notification)
│   ├── App.tsx           # Main routes
│   ├── main.tsx          # Entry point
│   └── vite-env.d.ts     # Vite types
├── index.html
├── tsconfig.json
├── tsconfig.node.json
├── tailwind.config.ts
├── postcss.config.ts
└── vite.config.ts
```

## Pages

| Route                      | Page                  | Access                    |
| -------------------------- | --------------------- | ------------------------- |
| `/`                        | Dashboard             | All                       |
| `/login`                   | Login                 | Public                    |
| `/register`                | Register              | Public                    |
| `/boards`                  | Boards                | All                       |
| `/boards/:id`              | Board detail (Kanban) | All                       |
| `/my-tasks`                | My tasks              | All                       |
| `/my-applications`         | My applications       | ADMIN, MODULE_RESPONSIBLE |
| `/machines`                | Machines              | All                       |
| `/machines/:id`            | Machine detail        | All                       |
| `/companies`               | Companies             | ADMIN                     |
| `/profile`                 | Profile               | All                       |
| `/notifications`           | Notifications         | All                       |
| `/admin`                   | Administration        | ADMIN                     |

## Features

- **Kanban drag & drop** with @dnd-kit
- **Rich text editor** with @tiptap
- **Internationalization** ES/EN with react-i18next
- **Real-time notifications** via Socket.io
- **Transparent token auto-refresh**
- **Dashboard charts** with Recharts
- **Excel export** for boards and machines
- **File upload**: Task images (5MB), machine documents (20MB)

## Scripts

```bash
npm run dev         # Development with Vite
npm run build       # Typecheck + production build
npm run preview     # Preview production build
npm run typecheck   # TypeScript type check
npm run lint        # Linter
npm run test        # Tests with Vitest
```

## Environment Variables

| Variable       | Description   | Example                 |
| -------------- | ------------- | ----------------------- |
| `VITE_API_URL` | API base URL  | `/api`                  |
| `VITE_WS_URL`  | WebSocket URL | `http://localhost:3000` |
