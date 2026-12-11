# SprintGrid — Multi-Tenant Real-Time Workspace & Sprint Platform

A full-stack team task and sprint management platform built with **React 19**, **Node.js / Express 5**, **MongoDB / Mongoose**, **Socket.IO**, **Recharts**, and **ExcelJS**—featuring multi-tenant workspace RBAC, HTTP-only refresh token rotation, JWT-authenticated WebSocket rooms, optimistic concurrency control, SLA background workers, immutable audit logging, and multi-sheet Excel reporting.

---

## Architecture

```mermaid
flowchart LR
    subgraph Client["React 19 SPA (Vite + Tailwind v4)"]
        UI["Kanban / List / Calendar & Executive Analytics"]
        CTX["Auth, Workspace, Socket & Notification Contexts"]
        AX["Axios Client (Silent Refresh Queue)"]
        UI --> CTX
        UI --> AX
    end

    subgraph Server["Express 5 API + Socket.IO"]
        MW["Helmet · CORS · MongoSanitize · Rate Limit · Zod · Pino"]
        RBAC["JWT Protect + Workspace RBAC (OWNER, ADMIN, MEMBER, VIEWER)"]
        CTRL["Controllers & Services (Tasks, Analytics, ExcelJS, Audit)"]
        CRON["node-cron SLA Worker (Atomic Deduplication)"]
        SIO["Socket.IO Engine (io.use socketAuth, workspace & project rooms)"]
        MW --> RBAC --> CTRL
    end

    DB[("MongoDB (Compound Indexes, __v OCC, 90d TTL Notifications, AuditLogs)")]

    AX -->|"REST + HTTP-only Refresh Cookie"| MW
    CTX <-->|"Authenticated WebSockets (Presence, Moves, Comments, Alerts)"| SIO
    CTRL <--> DB
    CRON --> DB
    CRON --> SIO
```

---

## Security & RBAC Model

| Capability | OWNER | ADMIN | MEMBER | VIEWER |
| --- | :---: | :---: | :---: | :---: |
| View boards, tasks, comments, analytics & activity feed | ✅ | ✅ | ✅ | ✅ |
| Create tasks, drag-and-drop moves, subtasks & `@mentions` | ✅ | ✅ | ✅ | ❌ |
| Delete tasks, manage projects, invite/remove members | ✅ | ✅ | ❌ | ❌ |
| Export multi-sheet `.xlsx` & `.csv` executive reports | ✅ | ✅ | ❌ | ❌ |
| Promote/demote members to `OWNER` & update workspace | ✅ | ❌ | ❌ | ❌ |

### Hardening Controls
- **Short-lived Access JWT (`15m`) + HTTP-Only Refresh Token Rotation (`7d`)**: Refresh tokens are SHA-256 hashed in MongoDB with token-family reuse detection—replaying a rotated token revokes the entire session family.
- **NoSQL Injection & Payload Validation**: Strict `Zod` schemas on params, query, and body + `express-mongo-sanitize` + `helmet` + strict `CLIENT_URL` CORS + per-route `express-rate-limit`.
- **Optimistic Concurrency Control (`__v`)**: Task updates and Kanban moves validate version keys and return `409 Conflict` on concurrent edits.
- **Authenticated Socket.IO Rooms**: `io.use(socketAuth)` verifies the JWT before connection; workspace and project room joins verify MongoDB membership server-side.
- **Immutable Audit Trail & Observability**: Every task transition, reassignment, role change, and report export is logged to `AuditLog` with `X-Request-ID`, actor, before/after diff, and structured **Pino** logs.

---

## Quickstart (Docker Compose)

```bash
docker compose up --build
```

Seed demo workspace, RBAC accounts (`owner@sprintgrid.dev`, `admin@sprintgrid.dev`, `member1@sprintgrid.dev`, `viewer@sprintgrid.dev` / `Password123!`), and realistic sprint tasks:

```bash
docker compose exec backend npm run seed
```

- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:8000`
- **Readiness Probe**: `GET http://localhost:8000/health`

---

## Local Development

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

### 3. Automated Integration Tests
Tests cover JWT refresh rotation & reuse detection, multi-tenant RBAC isolation, task optimistic concurrency & audit logs, multi-sheet ExcelJS buffer validation, and authenticated `socket.io-client` room isolation:

```bash
cd backend
npm test
```
