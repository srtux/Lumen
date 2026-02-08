# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Lumen is a GCP Observability Explorer — a full-stack web app for monitoring and exploring Google Cloud Platform resources (logs, metrics, traces, alerts).

## Commands

```bash
npm run dev          # Start both client (5173) and server (3001) concurrently
npm run dev --prefix client   # Start Vite dev server only
npm run dev --prefix server   # Start Express server only (tsx watch)
cd client && npx tsc --noEmit # Type-check client
cd server && npx tsc --noEmit # Type-check server
cd client && npx vite build   # Production build
npm run lint             # ESLint check (from root)
npm run lint:fix         # ESLint auto-fix (from root)
npm run format           # Prettier format all files (from root)
npm run format:check     # Prettier check formatting (from root)
npm test --prefix server # Run server tests
npm test --prefix client # Run client tests
npm run test:coverage --prefix server  # Server coverage report
npm run test:coverage --prefix client  # Client coverage report
```

## Stack

- Frontend: Vite 6 + React 19 + TypeScript
- UI: Tailwind CSS 3 + Shadcn/ui (dark mode default, new-york style)
- Charts: Apache ECharts (via useRef/useEffect, not wrapper library)
- State: TanStack Query v5
- Routing: react-router-dom v6
- Backend: Express 4 + TypeScript (tsx for dev)
- GCP: REST APIs only via `gcpFetch` utility (google-auth-library for ADC tokens, NOT @google-cloud/* SDKs)

## Architecture

```
/client   — Vite SPA (React frontend, port 5173)
/server   — Express API proxy (port 3001)
/shared   — TypeScript type definitions used by both
```

**Data flow:** Browser → Vite dev proxy (`/api/*`) → Express routes → `gcpFetch` (attaches ADC Bearer token) → GCP REST APIs → typed response → React UI

**Server structure:**
- `server/src/lib/gcp-client.ts` — Core GCP utility: `gcpFetch<T>()`, `gcpFetchPaginated<T>()`, `getAccessToken()`, `getProjectId()`
- `server/src/services/` — One module per telemetry type (logging, monitoring, tracing, alerting), each wrapping GCP REST endpoints
- `server/src/routes/` — Express routers mapping `/api/*` to service methods
- `server/src/index.ts` — Express app entry, loads dotenv, mounts routes

**Client structure:**
- `client/src/components/ui/` — Shadcn/ui primitives (Button, Input, Table, Select, Card, Skeleton, Badge, Textarea)
- `client/src/components/` — Layout (sidebar + outlet), TimeSeriesChart (ECharts wrapper)
- `client/src/hooks/` — TanStack Query hooks (`useMutation` for user-triggered queries, `useQuery` for auto-fetch)
- `client/src/pages/` — LogsPage, MetricsPage, TracesPage, AlertsPage
- `client/src/lib/api.ts` — Typed fetch wrappers for all server endpoints

**Shared types** are imported via relative paths (`../../../shared/types/index.js` from server, same from client hooks). Client uses `@/` path alias for internal imports.

## GCP APIs

- Logging: POST `logging.googleapis.com/v2/entries:list`
- Monitoring: GET `monitoring.googleapis.com/v3/projects/{id}/timeSeries` and `/metricDescriptors`
- Tracing: GET `cloudtrace.googleapis.com/v1/projects/{id}/traces` (v1 API for reading; v2 is write-only)
- Alerting: GET `monitoring.googleapis.com/v3/projects/{id}/alertPolicies`
- Health: GET `cloudresourcemanager.googleapis.com/v1/projects/{id}`

## API Routes

- `POST /api/logs/query` — `{ filter, pageSize, orderBy }`
- `POST /api/metrics/query` — `{ filter, startTime, endTime, aggregation }`
- `GET /api/metrics/descriptors?filter=`
- `GET /api/traces?filter=&startTime=&endTime=`
- `GET /api/traces/:traceId`
- `GET /api/alerts/policies`
- `GET /api/alerts/incidents`
- `GET /api/health`

## Design System

- Dark mode first, high information density
- Status colors: green=#22c55e (healthy), amber=#f59e0b (degraded), red=#ef4444 (critical), purple=#a855f7 (trace)
- Monospace font (JetBrains Mono) for all data display
- Minimal margins, subtle borders (Linear/Vercel aesthetic)

## Conventions

- Strict TypeScript everywhere, no `any`
- All GCP calls go through `gcpFetch` in `server/src/lib/gcp-client.ts`
- Use Shadcn/ui components, do not build custom UI primitives
- `.env` at root with `GCP_PROJECT_ID` (read by server via dotenv)
- ADC auth: run `gcloud auth application-default login` before starting

## Internal Documentation

Before making changes, **read the relevant docs first**:

- `docs/architecture.md` — System architecture, data flow, design decisions
- `docs/gcp-authentication.md` — ADC setup, token lifecycle, IAM roles, troubleshooting
- `docs/api-reference.md` — All endpoints, request/response shapes, GCP mapping
- `docs/client-guide.md` — React patterns, TanStack Query, adding pages/hooks, shadcn/ui
- `docs/server-guide.md` — Express patterns, adding services/routes, gcpFetch utilities
- `docs/testing-guide.md` — Vitest setup, mocking patterns, coverage, writing tests
- `docs/shared-types.md` — Type system design, GCP API mapping, adding types

## Rules

### Read Docs First
- Before modifying any code, read the relevant documentation in `docs/`.
- For new features: read `docs/architecture.md`, then the relevant client/server guide.
- For GCP integration: read `docs/gcp-authentication.md` and `docs/api-reference.md`.
- For types: read `docs/shared-types.md` before adding or changing interfaces.
- For tests: read `docs/testing-guide.md` before writing any test.

### Test-Driven Development
- Write tests BEFORE or alongside implementation, not after.
- For new server services/routes: write the test file first with expected behavior, then implement.
- For new client hooks/pages: define the expected hook API in tests, then build the component.
- Every PR must include tests for all new/changed code. No exceptions.
- Run the full test suite before considering any task complete.

### 100% Test Coverage
- All code must have unit tests. Target 90%+ coverage for server, 80%+ for client.
- Server tests use Vitest + supertest. Client tests use Vitest + React Testing Library.
- Run `npm test --prefix server` and `npm test --prefix client` before committing.
- Test files live in `__tests__/` directories mirroring the source structure.
- Mock external dependencies (GCP APIs, fetch) — never make real API calls in tests.
- Test happy paths, error paths, edge cases, and parameter handling.
- Coverage reports: `npm run test:coverage --prefix server` and `npm run test:coverage --prefix client`.
- If coverage drops below thresholds, the build fails. Fix coverage before proceeding.

### Linting & Formatting
- All code must pass ESLint and Prettier checks before committing.
- Run `npm run lint` (ESLint) and `npm run format:check` (Prettier) from root.
- Auto-fix: `npm run lint:fix` and `npm run format`.
- ESLint uses flat config (eslint.config.js) with typescript-eslint strict rules.
- No `any` types. Use `@typescript-eslint/no-explicit-any: "error"`.
- Consistent type imports: `import type { Foo }` for type-only imports.
- Prettier: double quotes, semicolons, trailing commas (es5), 100 char width.
- Lint and format MUST pass before tests are considered complete.

### Documentation
- All exported functions, interfaces, types, and components must have JSDoc/TSDoc comments.
- Document parameters, return types, thrown errors, and side effects.
- Internal documentation should explain "why" not just "what".
- Every new file must have a module-level doc comment explaining its purpose.
- When adding new features, routes, services, or architectural changes, update:
  1. The relevant `docs/*.md` file(s) with the new functionality.
  2. `CLAUDE.md` if new commands, conventions, or API routes are introduced.
  3. `README.md` if the change affects quickstart, project structure, or scripts.

### Pre-Commit Checklist
Before committing any change, verify ALL of the following pass:
1. `npm test --prefix server` — all server tests pass
2. `npm test --prefix client` — all client tests pass
3. `npm run lint` — ESLint reports 0 errors
4. `npm run format:check` — Prettier reports all files formatted
5. Documentation is updated for any new/changed functionality
