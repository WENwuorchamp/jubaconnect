# JubaConnect – The All-in-One Smart City Platform

> **One City. One Platform. Every Service.**  
> **Primary City:** Juba City, South Sudan (multi-city extensible across South Sudan)

JubaConnect is a production-oriented full-stack Smart City platform connecting Juba residents, visitors, businesses, independent service providers, and authorized civic institutions through one unified digital ecosystem.

---

## Architecture & Documentation

- [System Architecture & External Integrations](docs/ARCHITECTURE.md)
- [Relational Database ERD (48 PostgreSQL Tables)](docs/DATABASE_ERD.md)
- [Production Deployment & Security Guide](docs/DEPLOYMENT.md)
- **Interactive API Docs (Swagger/OpenAPI):** `http://localhost:4000/api/docs` (once backend is running)

---

## Project Structure

```text
jubaconnect/
├── backend/                     # Node.js + Express + TypeScript + Prisma + Socket.IO
│   ├── prisma/
│   │   ├── schema.prisma        # 48 normalized relational PostgreSQL + PostGIS models
│   │   └── seed.ts              # Idempotent seed: Juba, 12 areas, 25 categories, [DEMO] data
│   ├── src/
│   │   ├── config/              # Env validation (Zod) & Prisma client
│   │   ├── docs/                # OpenAPI 3.0 specification
│   │   ├── middleware/          # JWT auth, RBAC authorize, rate limiting, error handling
│   │   ├── modules/
│   │   │   ├── auth/            # Register, Login, Refresh rotation, Verify, Password Reset
│   │   │   ├── directory/       # Homepage payload, 25+ categories, search & autocomplete
│   │   │   ├── civic/           # Emergency centre, announcements, institutions, city reports
│   │   │   ├── favorites/       # Resident & visitor saved services
│   │   │   └── admin/           # RBAC admin KPIs, audit logs, user directory
│   │   ├── sockets/             # Real-time Socket.IO notification gateway
│   │   └── utils/               # JWT signing/hashing, AppError, AuditLog writer
│   └── tests/                   # Vitest + Supertest integration tests
├── frontend/                    # Next.js 14 (App Router) + React + TypeScript + Tailwind CSS
│   └── src/
│       ├── app/                 # Homepage, Explore, Service Detail, Emergency, AI Assistant, Auth, Dashboard
│       ├── components/          # Navbar, MobileBottomNav, Footer, ServiceCard, VisitorGuideModal, UI
│       ├── context/             # AuthContext (JWT + automatic refresh token rotation)
│       └── lib/                 # Typed API client & starter EN/AR/Juba-AR i18n dictionary
├── mobile/                      # React Native (Expo) Android-first mobile app foundation
├── infrastructure/postgres/     # PostGIS + pg_trgm initialization SQL
├── docs/                        # Architecture, ERD, and Deployment guides
├── docker-compose.yml           # Local PostgreSQL 16 + PostGIS & Redis 7
└── package.json                 # Monorepo convenience scripts
```

---

## Prerequisites

- **Node.js** `>= 20.x` and **npm** `>= 10.x`
- **PostgreSQL 16** (either via **Docker Desktop** using `docker-compose.yml`, or a local PostgreSQL installation)

---

## Exact Terminal Commands to Run Locally

Run these commands from the project root directory:

### 1. Start PostgreSQL (+ PostGIS) & Redis
```powershell
docker compose up -d postgres redis
```
*(If using a local PostgreSQL installation instead of Docker, create a database named `jubaconnect_db` and update `DATABASE_URL` in `backend/.env`.)*

### 2. Install Dependencies
```powershell
npm run install:all
```

### 3. Configure Environment Files (if not already present)
```powershell
Copy-Item backend\.env.example backend\.env -ErrorAction SilentlyContinue
Copy-Item frontend\.env.example frontend\.env.local -ErrorAction SilentlyContinue
```

### 4. Generate Prisma Client, Run Migration & Seed PostgreSQL
```powershell
npm run db:generate
npm run db:migrate
npm run db:seed
```
*(Alternatively, use `npm run db:push` if you want to sync the schema without creating a migration folder yet.)*

### 5. Start the Backend API (Terminal 1)
```powershell
npm run dev:backend
```
- API Base URL: `http://localhost:4000/api/v1`
- Health Check: `http://localhost:4000/api/v1/health`
- Swagger UI: `http://localhost:4000/api/docs`

### 6. Start the Next.js Frontend (Terminal 2)
```powershell
npm run dev:frontend
```
- Web Application: `http://localhost:3000`

### 7. Run Automated Backend Tests & Typechecks
```powershell
npm run test:backend
npm --prefix backend run typecheck
npm --prefix frontend run typecheck
```

---

## Seeded Demo Accounts (Local Development Only)

All seeded accounts use the password: **`JubaConnect123!`**

| Role | Email | Capabilities |
| :--- | :--- | :--- |
| **Administrator** | `admin@demo.jubaconnect.local` | Full platform KPIs, audit logs, dynamic service category creation |
| **Resident** | `resident@demo.jubaconnect.local` | Explore, save favorites, submit tracked city problem reports |
| **Visitor / Tourist** | `visitor@demo.jubaconnect.local` | Visitor onboarding guide, language switcher, saved places |
| **Business Owner** | `business@demo.jubaconnect.local` | Business profile & verification workflow |
| **Service Provider** | `provider@demo.jubaconnect.local` | Independent technician profile & job availability |
| **Government Institution** | `institution@demo.jubaconnect.local` | Institutional announcements & civic desk |

---

## Data Integrity & Safety Commitments

- **Demo Data Transparency:** All sample businesses, services, events, and announcements are flagged `isDemo: true` and displayed with a `DEMO` badge so fictitious entities are never mistaken for real Juba businesses.
- **No Fabricated Coordinates:** Sample `ServiceLocation` records set `isCoordinatesVerified: false` until verified by providers or administrators.
- **Admin-Verified Emergency Contacts:** Seeded emergency templates leave phone numbers `null` with `PENDING` status until real hotlines are verified by authorized administrators.
# JubaConnect-Full-Stack-Smart-City-Platform-
