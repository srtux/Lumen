# System Architecture

Lumen is a GCP Observability Explorer -- a full-stack monorepo that provides a browser-based UI for querying and visualizing Google Cloud Platform logs, metrics, traces, and alerts.

## High-Level Architecture

```
Browser (React SPA)
  |
  |  fetch("/api/*")
  v
Vite Dev Server (port 5173)
  |
  |  proxy "/api" -> http://localhost:3001
  v
Express API Server (port 3001)
  |
  |  gcpFetch() with ADC Bearer token
  v
GCP REST APIs
  |-- Cloud Logging v2      (logging.googleapis.com)
  |-- Cloud Monitoring v3   (monitoring.googleapis.com)
  |-- Cloud Trace v1        (cloudtrace.googleapis.com)
  |-- Resource Manager v1   (cloudresourcemanager.googleapis.com)
```

## Monorepo Structure

```
Lumen/
  .env                     # GCP_PROJECT_ID (git-ignored)
  .prettierrc              # Prettier config: double quotes, semicolons, 100 chars
  eslint.config.js         # ESLint v9 flat config (shared across all packages)
  package.json             # Root: concurrently, eslint, prettier
  tsconfig.base.json       # Shared TypeScript compiler options

  client/                  # React frontend
    package.json           # Vite, React 19, TanStack Query, ECharts, shadcn/ui
    vite.config.ts         # Dev server, proxy, Vitest, path alias
    tailwind.config.ts     # Dark mode, status colors, JetBrains Mono
    index.html             # class="dark" on <html>, Google Fonts link
    components.json        # shadcn/ui configuration
    tsconfig.json          # Extends base, adds DOM libs, JSX, @/ path alias
    src/
      main.tsx             # React DOM entry point, StrictMode
      App.tsx              # QueryClient, BrowserRouter, route definitions
      index.css            # Tailwind directives, CSS variable theming
      lib/
        api.ts             # fetchApi<T>() wrapper, typed api object
        utils.ts           # cn() class merging helper
      hooks/
        useLogs.ts         # useMutation for log queries
        useMetrics.ts      # useMutation for time series, useQuery for descriptors
        useTraces.ts       # useMutation for trace list and trace detail
        useAlerts.ts       # useQuery for policies and incidents
      pages/
        LogsPage.tsx       # Filter textarea, time range, results table
        MetricsPage.tsx    # Descriptor select, ECharts visualization
        TracesPage.tsx     # Filter, trace table, span tree detail view
        AlertsPage.tsx     # Policies table, incidents table
      components/
        Layout.tsx         # Sidebar navigation + Outlet
        TimeSeriesChart.tsx# ECharts wrapper with tree-shaking and dark theme
        ui/                # shadcn/ui components (button, input, etc.)
      __tests__/           # Mirrors src/ structure

  server/                  # Express API backend
    package.json           # Express 4, google-auth-library, dotenv
    vitest.config.ts       # Node environment, 90% coverage thresholds
    tsconfig.json          # Extends base, adds Node types
    src/
      index.ts             # Express app setup, CORS, route mounting
      lib/
        gcp-client.ts      # GoogleAuth singleton, gcpFetch, gcpFetchPaginated
      services/
        logging.ts         # queryLogs(), listResourceTypes()
        monitoring.ts      # queryTimeSeries(), listMetricDescriptors()
        tracing.ts         # listTraces(), getTrace()
        alerting.ts        # listAlertPolicies(), listIncidents()
      routes/
        health.ts          # GET /api/health
        logs.ts            # POST /api/logs/query
        metrics.ts         # POST /api/metrics/query, GET /api/metrics/descriptors
        traces.ts          # GET /api/traces, GET /api/traces/:traceId
        alerts.ts          # GET /api/alerts/policies, GET /api/alerts/incidents
      __tests__/           # Mirrors src/ structure

  shared/                  # Shared TypeScript types
    types/
      index.ts             # Barrel re-export
      common.ts            # TimeInterval, GcpError, PaginatedResponse<T>, TimeRangePreset
      logs.ts              # LogEntry, LogQueryRequest, LogQueryResponse
      metrics.ts           # MetricDescriptor, TimeSeries, MetricsQueryRequest/Response
      traces.ts            # Span, Trace, TraceSummary, TraceListResponse, TraceDetailResponse
      alerts.ts            # AlertCondition, AlertPolicy, Incident
```

## Data Flow

A typical request flows through the system as follows:

1. **User interaction**: The user fills in a filter and clicks "Query" on a page component (e.g., `LogsPage`).

2. **React hook**: The page calls a TanStack Query mutation (e.g., `useLogs().mutate(request)`).

3. **API client**: The mutation calls the typed API client function (e.g., `api.logs.query(request)`), which calls `fetchApi<T>()` with the appropriate URL and request body.

4. **Vite proxy**: In development, the browser sends the request to `localhost:5173/api/logs/query`. Vite's dev server proxy forwards it to `localhost:3001/api/logs/query`.

5. **Express route**: The Express router at `/api/logs` receives the POST request, extracts the body, and calls the service function (e.g., `queryLogs(request)`).

6. **Service layer**: The service function uses `gcpFetch<T>()` to make an authenticated HTTP request to the GCP REST API. `gcpFetch` automatically:
   - Obtains a fresh OAuth2 access token from Application Default Credentials
   - Attaches it as a `Bearer` token in the `Authorization` header
   - Sends the request with `Content-Type: application/json`
   - Parses the response JSON and returns it typed as `T`
   - Throws a descriptive error on non-2xx responses

7. **Response chain**: The service returns a typed response to the route, which sends it as JSON to the client. The API client parses it, TanStack Query stores it, and the React component re-renders with the data.

## Why REST APIs Instead of @google-cloud/* SDKs

The project uses GCP REST APIs directly via `gcpFetch` rather than the official `@google-cloud/logging`, `@google-cloud/monitoring`, and `@google-cloud/trace-agent` Node.js client libraries. The reasons for this decision:

1. **Bundle size**: The GCP client libraries are large and pull in many transitive dependencies (gRPC, protobuf). Using raw HTTP with `google-auth-library` for authentication keeps the dependency tree minimal.

2. **Transparency**: Direct REST calls make it explicit exactly which API endpoints are called, what parameters are sent, and what response shapes are expected. There is no abstraction layer hiding the GCP API behavior.

3. **Simplicity**: The application only needs a handful of read-only API calls. A full SDK is unnecessary for simple GET/POST requests.

4. **Shared auth**: A single `GoogleAuth` singleton and `gcpFetch` utility handles all authentication and error handling uniformly across all GCP APIs.

5. **Type control**: Shared types in `/shared/types/` define exactly the response shapes the application uses, rather than depending on auto-generated protobuf types from the SDKs.

## How the Vite Proxy Works

In development, both the client and server run simultaneously (via `concurrently`):

- **Client**: Vite dev server on port **5173** serves the React application with HMR
- **Server**: Express API on port **3001** handles all `/api/*` requests

The proxy is configured in `client/vite.config.ts`:

```typescript
server: {
  port: 5173,
  proxy: {
    "/api": {
      target: "http://localhost:3001",
      changeOrigin: true,
    },
  },
},
```

When the browser makes a request to `/api/logs/query`, Vite intercepts it (because the path starts with `/api`) and forwards the full request to `http://localhost:3001/api/logs/query`. This avoids CORS issues during development since the browser sees all requests going to the same origin.

The server also has CORS configured for `http://localhost:5173` as a safety net:

```typescript
app.use(cors({ origin: "http://localhost:5173" }));
```

In production, a reverse proxy (e.g., nginx) would serve the built client assets and proxy `/api/*` requests to the Express server, eliminating the need for the Vite proxy.

## Port Assignments

| Service        | Port | Purpose                                    |
| -------------- | ---- | ------------------------------------------ |
| Vite dev server| 5173 | Serves React app, HMR, proxies `/api/*`    |
| Express API    | 3001 | Handles API requests, talks to GCP         |

The Express port can be overridden via the `PORT` environment variable. The Vite port is set in `vite.config.ts` and is not configurable via env.

## Related Documentation

- [GCP Authentication](./gcp-authentication.md) -- How ADC and token management work
- [API Reference](./api-reference.md) -- All API endpoints with examples
- [Server Guide](./server-guide.md) -- Backend development patterns
- [Client Guide](./client-guide.md) -- Frontend development patterns
- [Shared Types](./shared-types.md) -- Type system reference
- [Testing Guide](./testing-guide.md) -- How to write and run tests
