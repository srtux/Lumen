# Backend Development Guide

The Lumen server is an Express 4 application written in TypeScript, running via `tsx` (a TypeScript execution engine) for development. It acts as a middleware between the React client and GCP REST APIs, handling authentication, request transformation, and error handling.

## Project Setup

### Key Technologies

| Technology          | Version | Purpose                                     |
| ------------------- | ------- | ------------------------------------------- |
| Express             | 4.x     | HTTP server framework                       |
| TypeScript           | 5.7+    | Type safety                                 |
| tsx                  | 4.x     | TypeScript execution with watch mode        |
| google-auth-library  | 9.x     | Application Default Credentials for GCP     |
| dotenv               | 16.x    | Environment variable loading                |
| Vitest               | 4.x     | Test runner                                 |
| supertest            | 7.x     | HTTP assertion library for route tests      |

### Development Commands

```bash
cd server

npm run dev          # Start with tsx watch (auto-restart on changes)
npm run build        # Compile TypeScript with tsc
npm run start        # Run compiled JS from dist/
npm test             # Run tests once
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage report
```

### How tsx Works

The `dev` script uses `tsx watch src/index.ts`, which:
- Executes TypeScript directly without a separate compilation step.
- Watches for file changes and restarts the process automatically.
- Supports ESM (`"type": "module"` in package.json) and top-level await.

This is why you see `.js` extensions in import statements even though the source files are `.ts` -- TypeScript's ESM module resolution requires the output extension:

```typescript
import { queryLogs } from "../services/logging.js";
```

## Server Architecture

### Entry Point (index.ts)

`server/src/index.ts` performs four things:

1. **Loads environment variables** from `../../.env` (project root) using dotenv.
2. **Configures CORS** for `http://localhost:5173` (the Vite dev server).
3. **Mounts route handlers** under `/api/*`.
4. **Starts listening** on port 3001 (or `PORT` env var).

```
dotenv.config() → loads .env from project root
     ↓
express() → creates app
     ↓
cors() → allows requests from localhost:5173
express.json() → parses JSON request bodies
     ↓
app.use("/api/health", healthRouter)
app.use("/api/logs", logsRouter)
app.use("/api/metrics", metricsRouter)
app.use("/api/traces", tracesRouter)
app.use("/api/alerts", alertsRouter)
     ↓
app.listen(3001)
```

### Important: dotenv Path Resolution

The `.env` file is at the project root (`Lumen/.env`), not inside `server/`. The path is resolved using `import.meta.url`:

```typescript
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, "../../.env") });
```

Since `__dirname` resolves to `Lumen/server/src`, going up two levels reaches `Lumen/`. This is important -- if you move `index.ts` to a different directory depth, the path must be updated.

**The dotenv import must happen before any code that reads `process.env`**, which is why it appears at the top of `index.ts`, before the Express and route imports.

## The Three-Layer Pattern

Every GCP feature follows a consistent three-layer pattern:

```
Route (HTTP handling) → Service (GCP API logic) → gcp-client (authenticated fetch)
```

### Layer 1: Route (`server/src/routes/`)

Routes handle HTTP concerns only:
- Extract parameters from `req.body`, `req.query`, or `req.params`
- Call the service function
- Return JSON responses
- Catch errors and return appropriate status codes

```typescript
// routes/logs.ts
logsRouter.post("/query", async (req, res) => {
  try {
    const request = req.body as LogQueryRequest;
    const result = await queryLogs(request);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});
```

Routes do **not** import or use `gcpFetch` directly (except the health route, which is simple enough to inline).

### Layer 2: Service (`server/src/services/`)

Services contain the GCP API logic:
- Resolve the project ID
- Construct the GCP API URL and parameters
- Call `gcpFetch` or `gcpFetchPaginated`
- Transform GCP responses into the shapes defined in `shared/types/`

```typescript
// services/logging.ts
export async function queryLogs(request: LogQueryRequest): Promise<LogQueryResponse> {
  const projectId = await getProjectId();
  const body = {
    resourceNames: [`projects/${projectId}`],
    filter: request.filter,
    pageSize: request.pageSize ?? 100,
    orderBy: request.orderBy ?? "timestamp desc",
    ...(request.pageToken ? { pageToken: request.pageToken } : {}),
  };

  const response = await gcpFetch<{
    entries?: LogEntry[];
    nextPageToken?: string;
  }>(`${LOGGING_API}/entries:list`, { method: "POST", body });

  return {
    entries: response.entries ?? [],
    nextPageToken: response.nextPageToken,
  };
}
```

### Layer 3: GCP Client (`server/src/lib/gcp-client.ts`)

The GCP client handles authentication and HTTP communication. See [GCP Authentication](./gcp-authentication.md) for details.

## Adding a New Service Module

### Step 1: Create the Service File

Create `server/src/services/new-service.ts`:

```typescript
import { gcpFetch, getProjectId } from "../lib/gcp-client.js";
import type { NewThing, NewThingRequest, NewThingResponse } from "../../../shared/types/index.js";

const API_BASE = "https://some-gcp-api.googleapis.com/v1";

export async function listNewThings(filter?: string): Promise<NewThing[]> {
  const projectId = await getProjectId();
  const params: Record<string, string> = {};
  if (filter) {
    params.filter = filter;
  }

  const response = await gcpFetch<{
    things?: NewThing[];
    nextPageToken?: string;
  }>(`${API_BASE}/projects/${projectId}/things`, { params });

  return response.things ?? [];
}
```

### Step 2: Create the Route

Create `server/src/routes/new-route.ts`:

```typescript
import { Router } from "express";
import { listNewThings } from "../services/new-service.js";

export const newRouter = Router();

newRouter.get("/", async (req, res) => {
  try {
    const filter = req.query.filter as string | undefined;
    const things = await listNewThings(filter);
    res.json(things);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});
```

### Step 3: Mount the Route

In `server/src/index.ts`:

```typescript
import { newRouter } from "./routes/new-route.js";

app.use("/api/new-things", newRouter);
```

### Step 4: Write Tests

Create test files at:
- `server/src/__tests__/services/new-service.test.ts`
- `server/src/__tests__/routes/new-route.test.ts`

See [Testing Guide](./testing-guide.md) for patterns.

## The gcpFetch and gcpFetchPaginated Utilities

### gcpFetch\<T\>(url, options?)

Makes a single authenticated request to a GCP REST API endpoint.

```typescript
// GET request
const data = await gcpFetch<{ items: Item[] }>("https://api.googleapis.com/v1/resource");

// GET with query parameters
const data = await gcpFetch<Response>("https://api.googleapis.com/v1/resource", {
  params: { filter: "active", pageSize: "50" },
});

// POST with JSON body
const data = await gcpFetch<Response>("https://api.googleapis.com/v1/resource:action", {
  method: "POST",
  body: { field: "value" },
});
```

**Options**:

| Field    | Type                           | Default | Description                    |
| -------- | ------------------------------ | ------- | ------------------------------ |
| `method` | `"GET"` or `"POST"`           | `"GET"` | HTTP method                    |
| `body`   | `Record<string, unknown>`     | --      | JSON body (POST only)          |
| `params` | `Record<string, string>`      | --      | URL query parameters           |

**Error handling**: Throws an `Error` with message format `"GCP API error {code}: {message}"` for non-2xx responses. Attempts to parse the error body as JSON first, falls back to status text.

### gcpFetchPaginated\<T\>(url, resultsKey, options?)

Fetches all pages of a paginated endpoint and returns concatenated results.

```typescript
// Fetch all items across all pages
const allItems = await gcpFetchPaginated<Item>(
  "https://api.googleapis.com/v1/items",
  "items"  // The key in the response JSON containing the array
);
```

**Pagination behavior by method**:
- **GET**: Adds `pageToken` as a query parameter for subsequent pages.
- **POST**: Adds `pageToken` to the request body for subsequent pages.

The function loops until `nextPageToken` is absent from the response.

## Error Handling Patterns

### Route-Level Error Handling

Every route handler wraps its logic in `try/catch`:

```typescript
router.get("/", async (req, res) => {
  try {
    const result = await someServiceFunction();
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});
```

This pattern ensures:
- All errors are caught, including async errors from GCP API calls.
- The error message is extracted safely (checking `instanceof Error` first).
- Non-Error exceptions (strings, objects) result in `"Unknown error"`.
- The response format is consistent: `{ "message": "..." }`.

### Special Cases

**Health route**: Returns 503 instead of 500, since a health check failure indicates the service is unavailable:

```typescript
res.status(503).json({ status: "error", message });
```

**Incidents route**: The service function itself catches errors and returns an empty array, since the incidents API may not be available:

```typescript
export async function listIncidents(): Promise<Incident[]> {
  try {
    // ... API call ...
  } catch {
    return [];
  }
}
```

### GCP Error Propagation

When `gcpFetch` encounters a non-2xx response, it throws an error with a descriptive message:

```
GCP API error 403: Permission denied
GCP API error 404: Not found
GCP API error 500: Internal Server Error
```

This error message propagates through the service to the route, where it becomes the `message` field in the JSON error response sent to the client.

## CORS Configuration

CORS is configured in `index.ts` to allow requests from the Vite dev server:

```typescript
app.use(cors({ origin: "http://localhost:5173" }));
```

This only allows the specific origin `http://localhost:5173`. In production, you would need to update this to the deployed frontend URL or use a more flexible configuration.

The CORS middleware is applied globally before route handlers, so all `/api/*` endpoints allow cross-origin requests from the configured origin.

In practice, CORS is not needed during development because the Vite proxy makes all requests appear same-origin to the browser. The CORS configuration is a safety net and is required if the client ever makes direct requests to port 3001.

## Environment Variables

| Variable         | Default | Description                                       |
| ---------------- | ------- | ------------------------------------------------- |
| `PORT`           | `3001`  | Server listen port                                |
| `GCP_PROJECT_ID` | --      | GCP project ID (falls back to ADC if not set)     |

All environment variables are loaded from `Lumen/.env` by dotenv at startup.

## Related Documentation

- [Architecture](./architecture.md) -- System overview
- [GCP Authentication](./gcp-authentication.md) -- How ADC and gcpFetch work
- [API Reference](./api-reference.md) -- All endpoints with examples
- [Testing Guide](./testing-guide.md) -- How to write server tests
- [Shared Types](./shared-types.md) -- Type definitions used by services
