# Lumen

**Vision:** Lumen is a unified GCP Observability Explorer that brings logs, metrics, traces, and alerts into a single, fast, dark-mode-first interface — giving engineers instant clarity into what their cloud infrastructure is doing, without switching between five different Google Cloud Console tabs.

## What is Lumen?

Lumen is a full-stack web application for monitoring and exploring Google Cloud Platform resources. It provides a streamlined, developer-focused interface for querying and visualizing the four pillars of observability:

- **Logs** — Search and filter Cloud Logging entries with custom queries and time ranges
- **Metrics** — Browse metric descriptors and chart time series data with interactive ECharts visualizations
- **Traces** — Explore distributed traces with a hierarchical span tree view
- **Alerts** — View alert policies and open incidents at a glance

All data is fetched directly from GCP REST APIs using Application Default Credentials — no additional infrastructure or third-party services required.

## Architecture

```
┌──────────────┐       ┌──────────────┐       ┌──────────────────┐
│              │  /api  │              │ REST  │                  │
│  React SPA   │──────→ │  Express API │──────→│  GCP APIs        │
│  (Vite)      │       │  Proxy       │  ADC  │  Logging         │
│  :5173       │←──────│  :3001       │←──────│  Monitoring      │
│              │       │              │       │  Cloud Trace     │
└──────────────┘       └──────────────┘       │  Alerting        │
                                              └──────────────────┘
```

```
/client   — Vite SPA (React 19 + TypeScript + Tailwind + shadcn/ui)
/server   — Express API proxy (TypeScript, tsx for dev)
/shared   — TypeScript type definitions shared by both
```

## Tech Stack

| Layer     | Technology                                                    |
|-----------|---------------------------------------------------------------|
| Frontend  | Vite 6, React 19, TypeScript                                 |
| UI        | Tailwind CSS 3, shadcn/ui (dark mode, new-york style)        |
| Charts    | Apache ECharts (tree-shaken, direct integration)             |
| State     | TanStack Query v5                                            |
| Routing   | react-router-dom v6                                          |
| Backend   | Express 4, TypeScript (tsx for dev)                          |
| GCP Auth  | google-auth-library (Application Default Credentials)        |
| Testing   | Vitest, React Testing Library, supertest                     |
| Linting   | ESLint v9 (flat config, typescript-eslint), Prettier         |

## Quickstart

### Prerequisites

- **Node.js** v18+ and npm
- **Google Cloud SDK** (`gcloud`) installed
- A GCP project with Logging, Monitoring, and Trace APIs enabled

### 1. Clone and install

```bash
git clone <repo-url> && cd Lumen
npm install
npm install --prefix server
npm install --prefix client
```

### 2. Configure GCP credentials

Authenticate with Application Default Credentials:

```bash
gcloud auth application-default login
```

Set your GCP project ID in the `.env` file at the project root:

```bash
echo "GCP_PROJECT_ID=your-project-id" > .env
```

### 3. Start development servers

```bash
npm run dev
```

This starts both servers concurrently:
- **Client** at [http://localhost:5173](http://localhost:5173)
- **Server** at [http://localhost:3001](http://localhost:3001)

The Vite dev server proxies all `/api/*` requests to the Express server automatically.

### 4. Verify

Open [http://localhost:5173](http://localhost:5173) in your browser. You should see the Lumen dashboard with the sidebar navigation. Navigate to the Logs page and run a query to confirm GCP connectivity.

You can also check the health endpoint directly:

```bash
curl http://localhost:3001/api/health
```

## Scripts

| Command                                | Description                          |
|----------------------------------------|--------------------------------------|
| `npm run dev`                          | Start client + server concurrently   |
| `npm run dev --prefix client`          | Start Vite dev server only           |
| `npm run dev --prefix server`          | Start Express server only            |
| `npm test --prefix server`             | Run server tests                     |
| `npm test --prefix client`             | Run client tests                     |
| `npm run test:coverage --prefix server`| Server test coverage report          |
| `npm run test:coverage --prefix client`| Client test coverage report          |
| `npm run lint`                         | ESLint check                         |
| `npm run lint:fix`                     | ESLint auto-fix                      |
| `npm run format`                       | Prettier format all files            |
| `npm run format:check`                 | Prettier check formatting            |

## API Routes

| Method | Endpoint                    | Description                     |
|--------|-----------------------------|---------------------------------|
| GET    | `/api/health`               | GCP connectivity check          |
| POST   | `/api/logs/query`           | Query Cloud Logging entries     |
| POST   | `/api/metrics/query`        | Query Monitoring time series    |
| GET    | `/api/metrics/descriptors`  | List available metric types     |
| GET    | `/api/traces`               | List traces with optional filter|
| GET    | `/api/traces/:traceId`      | Get detailed trace with spans   |
| GET    | `/api/alerts/policies`      | List alert policies             |
| GET    | `/api/alerts/incidents`     | List open incidents             |

## Documentation

Comprehensive internal documentation lives in the [`docs/`](docs/) folder:

| Document | Description |
|----------|-------------|
| [Architecture](docs/architecture.md) | System architecture, data flow, monorepo structure, design decisions |
| [GCP Authentication](docs/gcp-authentication.md) | ADC setup, token lifecycle, IAM roles, troubleshooting auth errors |
| [API Reference](docs/api-reference.md) | All endpoints with request/response shapes, curl examples, GCP mapping |
| [Client Guide](docs/client-guide.md) | React patterns, TanStack Query, adding pages/hooks, shadcn/ui, ECharts |
| [Server Guide](docs/server-guide.md) | Express patterns, adding services/routes, gcpFetch, error handling |
| [Testing Guide](docs/testing-guide.md) | Vitest setup, mocking patterns, coverage, writing new tests |
| [Shared Types](docs/shared-types.md) | Type system design, GCP API mapping, adding new types |

## Project Structure

```
Lumen/
├── client/
│   └── src/
│       ├── components/       # Layout, TimeSeriesChart, shadcn/ui
│       ├── hooks/            # TanStack Query hooks per telemetry type
│       ├── lib/              # API client, utilities
│       ├── pages/            # LogsPage, MetricsPage, TracesPage, AlertsPage
│       └── __tests__/        # Client test suite
├── server/
│   └── src/
│       ├── lib/              # GCP auth + fetch utilities
│       ├── services/         # Service modules (logging, monitoring, tracing, alerting)
│       ├── routes/           # Express route handlers
│       └── __tests__/        # Server test suite
├── shared/
│   └── types/                # TypeScript interfaces shared by client + server
├── docs/                     # Internal documentation (7 guides)
├── .env                      # GCP_PROJECT_ID (not committed)
├── eslint.config.js          # ESLint flat config
├── .prettierrc               # Prettier config
└── CLAUDE.md                 # AI agent guidance
```

## License

Private — all rights reserved.
