# Installation Guide

This guide covers three deployment scenarios: **local development**, **production server**, and **Docker**.

---

## 1. Local Development

### Prerequisites

- **Node.js** >= 18
- **PostgreSQL** >= 14 (running and accessible)

### Step 1 — Database Setup

Make sure PostgreSQL is running. The database will be created automatically by `db:migrate` if it doesn't exist (connects to the default `postgres` database to create it).

> If you prefer to create it manually: `CREATE DATABASE taskflow;`

### Step 2 — Install Dependencies

```bash
# From the project root
cd server
npm install

cd ../client
npm install

# (Optional) Install root-level dependencies for the `npm run dev` shortcut
cd ..
npm install
```

### Step 3 — Configure Environment Variables

```bash
# From the project root
cp .env.example server/.env
```

Edit `server/.env` and set your PostgreSQL credentials:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=taskflow
```

The rest of the defaults work for local development. SMTP settings are optional (emails will fail silently if not configured).

> **Note:** In development, Vite proxies `/api` and `/socket.io` requests to the backend automatically, so `VITE_API_URL` and `VITE_WS_URL` are not needed in the `.env` file.

### Step 4 — Database Initialization

```bash
cd server
npm run db:migrate
npm run db:seed

# (Optional) Load mock data for development/testing
npm run db:seed:dev
```

`db:seed` creates only the essential data:

| User          | Email              | Password   | Role  |
| ------------- | ------------------ | ---------- | ----- |
| Administrador | admin@taskflow.com | Admin1234! | ADMIN |

`db:seed:dev` adds mock data on top (companies, users, machines, boards, tasks):

| User           | Email               | Password  | Role               | Company     |
| -------------- | ------------------- | --------- | ------------------ | ----------- |
| María García   | maria@taskflow.com  | Test1234! | MODULE_RESPONSIBLE | ACME Corp   |
| Carlos López   | carlos@taskflow.com | Test1234! | MODULE_RESPONSIBLE | Global Tech |
| Ana Martínez   | ana@taskflow.com    | Test1234! | MEMBER             | ACME Corp   |
| Pedro Sánchez  | pedro@taskflow.com  | Test1234! | MEMBER             | Global Tech |

### Step 5 — Start the Application

**Option A — Two terminals (recommended):**

```bash
# Terminal 1 — Backend (hot reload)
cd server
npm run dev

# Terminal 2 — Frontend
cd client
npm run dev
```

**Option B — Single terminal (requires root `npm install`):**

```bash
# From the project root
npm run dev
```

- Backend: `http://localhost:3000` (API at `/api`, health check at `/health`)
- Frontend: `http://localhost:5173`

### Environment Variables Reference

| Variable                 | Description                | Default / Example          |
| ------------------------ | -------------------------- | -------------------------- |
| `NODE_ENV`               | Environment                | `development`              |
| `PORT`                   | Server port                | `3000`                     |
| `DB_HOST`                | PostgreSQL host            | `localhost`                |
| `DB_PORT`                | PostgreSQL port            | `5432`                     |
| `DB_USER`                | PostgreSQL user            | `postgres`                 |
| `DB_PASSWORD`            | PostgreSQL password        | —                          |
| `DB_NAME`                | Database name              | `taskflow`                 |
| `JWT_SECRET`             | JWT signing secret         | _(change in production)_   |
| `JWT_REFRESH_SECRET`     | JWT refresh signing secret | _(change in production)_   |
| `JWT_EXPIRATION`         | Access token lifetime      | `15m`                      |
| `JWT_REFRESH_EXPIRATION` | Refresh token lifetime     | `7d`                       |
| `SMTP_HOST`              | SMTP server                | `smtp.example.com`         |
| `SMTP_PORT`              | SMTP port                  | `587`                      |
| `SMTP_USER`              | SMTP user                  | —                          |
| `SMTP_PASS`              | SMTP password              | —                          |
| `SMTP_FROM`              | Sender address             | `"TaskFlow <noreply@...>"` |
| `CLIENT_URL`             | Frontend URL (CORS)        | `http://localhost:5173`    |

---

## 2. Production Server

### Prerequisites

- Node.js >= 18 (recommend using [nvm](https://github.com/nvm-sh/nvm))
- PostgreSQL >= 14
- Nginx (reverse proxy)
- PM2 (process manager)

### Step 1 — Clone and Install

```bash
git clone <repo-url> /opt/taskflow
cd /opt/taskflow

cd server && npm install --omit=dev
cd ../client && npm install && npm run build
```

### Step 2 — Configure Environment

```bash
cp .env.example server/.env
```

Edit `server/.env`:

```env
NODE_ENV=production
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_USER=taskflow_user
DB_PASSWORD=<strong-password>
DB_NAME=taskflow

JWT_SECRET=<random-64-char-string>
JWT_REFRESH_SECRET=<random-64-char-string>

CLIENT_URL=https://taskflow.example.com

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASS=<smtp-password>
SMTP_FROM="TaskFlow <noreply@example.com>"
```

### Step 3 — Database Initialization

```bash
cd server
npm run db:migrate
npm run db:seed   # Only on first deploy (essential data only)
```

### Step 4 — Start with PM2

```bash
npm install -g pm2

cd /opt/taskflow/server
pm2 start npm --name "taskflow-api" -- start
pm2 save
pm2 startup
```

### Step 5 — Nginx Configuration

```nginx
server {
    listen 80;
    server_name taskflow.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name taskflow.example.com;

    ssl_certificate     /etc/letsencrypt/live/taskflow.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/taskflow.example.com/privkey.pem;

    # Frontend (static files)
    root /opt/taskflow/client/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # API proxy
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket proxy
    location /socket.io/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    client_max_body_size 25M;
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

### Step 6 — SSL (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d taskflow.example.com
```

---

## 3. Docker

### Prerequisites

- Docker >= 20
- Docker Compose >= 2

### Quick Start

The project includes all necessary Docker files:

- `server/Dockerfile` — Backend image
- `client/Dockerfile` — Frontend multi-stage build (Node + Nginx)
- `client/nginx.conf` — Nginx config for the frontend container
- `docker-compose.yml` — Full stack orchestration (PostgreSQL + API + Frontend)

```bash
# Build and start all services
docker compose up -d --build

# Initialize database (create tables)
docker compose exec api npm run db:migrate

# Load essential data (first time only)
docker compose exec api npm run db:seed

# (Optional) Load mock data for testing
docker compose exec api npm run db:seed:dev

# View logs
docker compose logs -f api

# Stop all services
docker compose down

# Stop and remove volumes (WARNING: deletes database data)
docker compose down -v
```

The application will be available at `http://localhost` (port 80).

### Production with Docker

For production, create a `.env` file in the project root:

```env
DB_PASSWORD=<strong-password>
JWT_SECRET=<random-64-char-string>
JWT_REFRESH_SECRET=<random-64-char-string>
CLIENT_URL=https://taskflow.example.com
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@example.com
SMTP_PASS=<smtp-password>
SMTP_FROM="TaskFlow <noreply@example.com>"
```

Then add an external reverse proxy (Nginx/Traefik) with SSL in front of the `web` container.

---

## Troubleshooting

| Issue                       | Solution                                                                        |
| --------------------------- | ------------------------------------------------------------------------------- |
| Database connection refused | Verify PostgreSQL is running and credentials in `server/.env` are correct       |
| `uuid-ossp` error           | PostgreSQL >= 14 includes it by default; the init script enables it automatically |
| Database init fails         | Ensure the database exists and the user has CREATE/ALTER permissions            |
| Port 3000 already in use    | Change `PORT` in `server/.env` or stop the conflicting process                  |
| CORS errors                 | Check `CLIENT_URL` in `server/.env` matches the actual frontend URL             |
| WebSocket not connecting    | In dev mode, Vite proxies `/socket.io` automatically — no config needed         |
| Emails not sending          | SMTP is optional for local dev; check `SMTP_*` vars and server logs             |
| `npm run dev` at root fails | Run `npm install` at the project root to install `concurrently`                 |
| Docker build fails          | Ensure Docker >= 20 and Docker Compose >= 2 are installed                       |

### Windows: PowerShell Execution Policy

If you get an error like _"the execution of scripts is disabled on this system"_ when running `npm` or `npx`, run this in your PowerShell session before executing commands:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

This only affects the current terminal session and does not require admin privileges.
