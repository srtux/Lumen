# Testing Guide

Lumen uses Vitest as the test framework for both the server and client. Tests are organized in `__tests__/` directories that mirror the source structure.

## Test Framework and Configuration

### Why Vitest

Vitest was chosen because:
- **First-class Vite integration**: The client already uses Vite, so Vitest shares the same configuration (path aliases, TypeScript, JSX).
- **Jest-compatible API**: Familiar `describe`, `it`, `expect`, `vi.mock` patterns.
- **Fast**: Native ESM support and Vite's transform pipeline make test execution fast.
- **Single tool**: Both server and client use the same test runner, reducing tool sprawl.

### Server Configuration

**`server/vitest.config.ts`**:

```typescript
export default defineConfig({
  test: {
    globals: true,           // describe, it, expect available without imports
    environment: "node",     // Node.js environment (no DOM)
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "html"],
      include: ["src/**/*.ts"],
      exclude: ["src/index.ts"],    // Entry point excluded from coverage
      thresholds: {
        branches: 90,
        functions: 90,
        lines: 90,
        statements: 90,
      },
    },
    restoreMocks: true,      // Auto-restore mocks between tests
  },
});
```

### Client Configuration

Client tests are configured in **`client/vite.config.ts`** (under the `test` key):

```typescript
test: {
  globals: true,
  environment: "jsdom",        // Browser-like DOM environment
  setupFiles: ["./src/test/setup.ts"],
  coverage: {
    provider: "v8",
    reporter: ["text", "lcov", "html"],
    include: ["src/**/*.{ts,tsx}"],
    exclude: ["src/main.tsx", "src/vite-env.d.ts", "src/test/**", "src/index.css"],
    thresholds: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  restoreMocks: true,
},
```

**Test setup file** (`client/src/test/setup.ts`):

```typescript
import "@testing-library/jest-dom/vitest";
```

This imports custom matchers like `toBeInTheDocument()`, `toHaveValue()`, etc.

## Running Tests

### Commands

```bash
# Server tests
cd server
npm test                  # Run once
npm run test:watch        # Run in watch mode
npm run test:coverage     # Run with coverage report

# Client tests
cd client
npm test                  # Run once
npm run test:watch        # Run in watch mode
npm run test:coverage     # Run with coverage report
```

### Coverage Thresholds

| Package | Branches | Functions | Lines | Statements |
| ------- | -------- | --------- | ----- | ---------- |
| Server  | 90%      | 90%       | 90%   | 90%        |
| Client  | 80%      | 80%       | 80%   | 80%        |

If coverage drops below these thresholds, `npm run test:coverage` will fail. The server has higher thresholds because its code is simpler and more testable (pure functions, no UI).

## Server Testing Patterns

### Mocking gcpFetch for Service Tests

Service tests mock the entire `gcp-client` module using `vi.mock`. This prevents any real GCP API calls during testing.

**Pattern**: `server/src/__tests__/services/logging.test.ts`

```typescript
import { vi, describe, it, expect, beforeEach } from "vitest";

// Mock the entire gcp-client module (hoisted to top of file by Vitest)
vi.mock("../../lib/gcp-client.js", () => ({
  gcpFetch: vi.fn(),
  getProjectId: vi.fn(),
  getAccessToken: vi.fn(),
  gcpFetchPaginated: vi.fn(),
}));

// Import after mock declaration (vi.mock is hoisted, so order is safe)
import { gcpFetch, getProjectId } from "../../lib/gcp-client.js";
import { queryLogs } from "../../services/logging.js";

// Create typed mock references
const mockGcpFetch = vi.mocked(gcpFetch);
const mockGetProjectId = vi.mocked(getProjectId);

// Set default mock return values
beforeEach(() => {
  mockGetProjectId.mockResolvedValue("test-project");
});

describe("queryLogs", () => {
  it("sends correct POST body", async () => {
    mockGcpFetch.mockResolvedValue({
      entries: [{ insertId: "abc", /* ... */ }],
      nextPageToken: "next-token",
    });

    const result = await queryLogs({ filter: 'severity="ERROR"' });

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://logging.googleapis.com/v2/entries:list",
      {
        method: "POST",
        body: {
          resourceNames: ["projects/test-project"],
          filter: 'severity="ERROR"',
          pageSize: 100,
          orderBy: "timestamp desc",
        },
      }
    );
    expect(result.entries).toHaveLength(1);
  });
});
```

**Key points**:
- `vi.mock("../../lib/gcp-client.js", ...)` replaces the real module with mock functions.
- `vi.mocked()` provides TypeScript typing for the mock.
- `mockGetProjectId.mockResolvedValue("test-project")` sets a default project ID for all tests.
- Each test configures `mockGcpFetch.mockResolvedValue(...)` with the expected GCP API response.

### Testing Routes with supertest

Route tests create a minimal Express app and use supertest to make HTTP requests.

**Pattern**: `server/src/__tests__/routes/logs.test.ts`

```typescript
import { vi, describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";

// Mock the service module (not gcp-client)
vi.mock("../../services/logging.js", () => ({
  queryLogs: vi.fn(),
}));

import { queryLogs } from "../../services/logging.js";
import { logsRouter } from "../../routes/logs.js";

const mockQueryLogs = vi.mocked(queryLogs);

// Create a minimal Express app for testing
const app = express();
app.use(express.json());
app.use("/", logsRouter);

describe("POST /query", () => {
  it("passes request body to queryLogs and returns result", async () => {
    const mockResponse = { entries: [/* ... */], nextPageToken: "next" };
    mockQueryLogs.mockResolvedValue(mockResponse);

    const res = await request(app)
      .post("/query")
      .send({ filter: 'severity="ERROR"', pageSize: 50 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(mockResponse);
    expect(mockQueryLogs).toHaveBeenCalledWith({
      filter: 'severity="ERROR"',
      pageSize: 50,
    });
  });

  it("handles service errors with 500", async () => {
    mockQueryLogs.mockRejectedValue(new Error("GCP API error 500: Internal"));

    const res = await request(app)
      .post("/query")
      .send({ filter: "test" });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "GCP API error 500: Internal" });
  });
});
```

**Key points**:
- Route tests mock the **service module**, not gcp-client. This tests the route's HTTP handling independently.
- `express()` creates a fresh app with `express.json()` middleware.
- The router is mounted at `/` (not `/api/logs`) because `logsRouter` defines its own sub-paths (e.g., `/query`).
- Tests verify both the response status/body and that the service was called with the correct arguments.

### Testing gcp-client.ts

The gcp-client tests are more complex because they need to mock `GoogleAuth` at the module level.

**Pattern**: `server/src/__tests__/lib/gcp-client.test.ts`

```typescript
// Shared mock container (avoids TDZ issues)
const mocks = {
  getClient: vi.fn(),
  getProjectId: vi.fn(),
  getAccessToken: vi.fn(),
  fetch: vi.fn(),
};

// Mock global fetch
vi.stubGlobal("fetch", mocks.fetch);

// Use vi.doMock + dynamic import to mock GoogleAuth
let gcpFetch: typeof import("../../lib/gcp-client.js").gcpFetch;

beforeAll(async () => {
  vi.doMock("google-auth-library", () => ({
    GoogleAuth: class MockGoogleAuth {
      getClient = mocks.getClient;
      getProjectId = mocks.getProjectId;
    },
  }));

  const mod = await import("../../lib/gcp-client.js");
  gcpFetch = mod.gcpFetch;
});
```

This approach uses `vi.doMock` (not hoisted) combined with dynamic `import()` to ensure the mock is in place before the module loads the `GoogleAuth` constructor.

## Client Testing Patterns

### Mocking Hooks for Page Tests

Page tests mock the hook module and control the return value to test different UI states.

**Pattern**: `client/src/__tests__/pages/LogsPage.test.tsx`

```typescript
import { describe, it, expect, vi, type Mock } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LogsPage } from "@/pages/LogsPage";

// Mock the hook module
vi.mock("@/hooks/useLogs", () => ({
  useLogs: vi.fn(),
}));

import { useLogs } from "@/hooks/useLogs";

// Helper to create a QueryClientProvider wrapper
function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("LogsPage", () => {
  it("shows loading skeletons when pending", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: true,
      error: null,
    });

    render(<LogsPage />, { wrapper: createWrapper() });

    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBe(5);
  });

  it("shows error message", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: new Error("Query failed"),
    });

    render(<LogsPage />, { wrapper: createWrapper() });

    expect(screen.getByText("Query failed")).toBeInTheDocument();
  });

  it("calls mutate when query button clicked", async () => {
    const user = userEvent.setup();
    const mutateFn = vi.fn();

    (useLogs as Mock).mockReturnValue({
      mutate: mutateFn,
      data: null,
      isPending: false,
      error: null,
    });

    render(<LogsPage />, { wrapper: createWrapper() });

    await user.click(screen.getByRole("button", { name: "Query" }));

    expect(mutateFn).toHaveBeenCalledTimes(1);
  });
});
```

**Key points**:
- Mock the **hook**, not the API client. This isolates the component's rendering logic from network calls.
- Use `(hookFn as Mock).mockReturnValue(...)` to control the hook's return value for each test.
- Always wrap components in `QueryClientProvider` with `retry: false` to prevent retries during tests.
- Use `userEvent.setup()` for simulating user interactions (preferred over `fireEvent`).
- Create a new `QueryClient` for each test wrapper to avoid shared state.

### Testing Hooks

Hook tests use `renderHook` from React Testing Library.

**Pattern**: `client/src/__tests__/hooks/useLogs.test.tsx`

```typescript
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLogs } from "@/hooks/useLogs";

// Mock the API client
vi.mock("@/lib/api", () => ({
  api: {
    logs: { query: vi.fn() },
  },
}));

import { api } from "@/lib/api";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("useLogs", () => {
  it("calls api.logs.query with the given request", async () => {
    vi.mocked(api.logs.query).mockResolvedValue({ entries: [] });

    const { result } = renderHook(() => useLogs(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({ filter: "test" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(api.logs.query).toHaveBeenCalledWith({ filter: "test" });
  });
});
```

### Testing the API Client

API client tests mock `global.fetch` directly.

**Pattern**: `client/src/__tests__/lib/api.test.ts`

```typescript
import { api } from "@/lib/api";

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

function mockFetchOk(data: unknown) {
  (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
    ok: true,
    json: () => Promise.resolve(data),
  });
}

function mockFetchError(status: number, body: { message: string }) {
  (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
    ok: false,
    status,
    statusText: "Internal Server Error",
    json: () => Promise.resolve(body),
  });
}

describe("api.logs.query()", () => {
  it("sends POST with correct body", async () => {
    const request = { filter: "test", pageSize: 100 };
    mockFetchOk({ entries: [] });

    await api.logs.query(request);

    expect(fetch).toHaveBeenCalledWith("/api/logs/query", {
      headers: { "Content-Type": "application/json" },
      method: "POST",
      body: JSON.stringify(request),
    });
  });
});
```

## The vi.mock Hoisting Pattern

Vitest (like Jest) **hoists** `vi.mock()` calls to the top of the file, before any imports. This means you can write:

```typescript
vi.mock("@/lib/api", () => ({
  api: { logs: { query: vi.fn() } },
}));

import { api } from "@/lib/api";
```

Even though the `import` appears after the `vi.mock`, the mock is applied first. The import receives the mocked module.

### When vi.mock Hoisting Causes Problems

The hoisting behavior causes **Temporal Dead Zone (TDZ)** issues when the mock factory references variables that are not yet defined:

```typescript
// THIS DOES NOT WORK:
const mockFn = vi.fn();
vi.mock("some-module", () => ({ fn: mockFn }));  // mockFn is in TDZ!
```

**Solutions**:

1. **Use `vi.fn()` inside the factory**:
   ```typescript
   vi.mock("some-module", () => ({ fn: vi.fn() }));
   import { fn } from "some-module";
   // Then use vi.mocked(fn) in tests
   ```

2. **Use `vi.doMock` + dynamic import** (not hoisted):
   ```typescript
   const mocks = { fn: vi.fn() };

   beforeAll(async () => {
     vi.doMock("some-module", () => ({ fn: mocks.fn }));
     const mod = await import("some-module");
     // Use mod.fn in tests
   });
   ```

3. **Shared mock container** (used in gcp-client tests):
   ```typescript
   const mocks = { fn: vi.fn() };
   // vi.mock factory can reference `mocks` because it's a const declaration
   // that is initialized before the hoisted vi.mock runs
   ```

## Writing a New Test

### Server: New Service Test

1. Create `server/src/__tests__/services/new-service.test.ts`.
2. Mock `gcp-client.js`:
   ```typescript
   vi.mock("../../lib/gcp-client.js", () => ({
     gcpFetch: vi.fn(),
     getProjectId: vi.fn(),
     getAccessToken: vi.fn(),
     gcpFetchPaginated: vi.fn(),
   }));
   ```
3. Import the service function and mocked dependencies.
4. Set `mockGetProjectId.mockResolvedValue("test-project")` in `beforeEach`.
5. Write tests that configure `mockGcpFetch.mockResolvedValue(...)` and verify:
   - The service called `gcpFetch` with the correct URL, method, and params/body.
   - The service correctly transforms the GCP response.
   - Edge cases: empty responses, missing fields, error propagation.

### Server: New Route Test

1. Create `server/src/__tests__/routes/new-route.test.ts`.
2. Mock the **service module** (not gcp-client):
   ```typescript
   vi.mock("../../services/new-service.js", () => ({
     listNewThings: vi.fn(),
   }));
   ```
3. Create a minimal Express app mounting the router.
4. Write tests using `supertest` that verify:
   - Success responses (status 200, correct body).
   - Error responses (status 500, correct error message).
   - Request parameters are passed through correctly.

### Client: New Hook Test

1. Create `client/src/__tests__/hooks/useNewHook.test.tsx`.
2. Mock `@/lib/api`:
   ```typescript
   vi.mock("@/lib/api", () => ({
     api: { newResource: { list: vi.fn() } },
   }));
   ```
3. Use `renderHook` with a `QueryClientProvider` wrapper.
4. For mutations: call `result.current.mutate()` and use `waitFor` to check `isSuccess`.
5. For queries: the hook fires automatically -- use `waitFor` to check `isSuccess`.

### Client: New Page Test

1. Create `client/src/__tests__/pages/NewPage.test.tsx`.
2. Mock the **hook module**:
   ```typescript
   vi.mock("@/hooks/useNewHook", () => ({
     useNewHook: vi.fn(),
   }));
   ```
3. Control the hook's return value for each test case (loading, error, empty, data).
4. Test:
   - Initial render state.
   - Loading skeleton visibility.
   - Error message display.
   - Data rendering.
   - User interactions (clicks, form submissions).

## Common Testing Patterns

### Asserting Called With

```typescript
expect(mockFn).toHaveBeenCalledWith(expectedArgs);
expect(mockFn).toHaveBeenCalledOnce();
expect(mockFn).toHaveBeenCalledTimes(2);
```

### Asserting Async Errors

```typescript
await expect(someAsyncFn()).rejects.toThrow("Expected error message");
```

### waitFor in Client Tests

Use `waitFor` when testing async state changes (e.g., mutation completion):

```typescript
await waitFor(() => {
  expect(result.current.isSuccess).toBe(true);
});
```

### Testing "No Results" States

```typescript
it("shows empty state message", () => {
  (useHook as Mock).mockReturnValue({
    mutate: vi.fn(),
    data: { entries: [] },
    isPending: false,
    error: null,
  });

  render(<Page />, { wrapper: createWrapper() });
  expect(screen.getByText("No results found.")).toBeInTheDocument();
});
```

## Test File Structure

```
server/src/__tests__/
  lib/
    gcp-client.test.ts        # GoogleAuth, gcpFetch, gcpFetchPaginated
  services/
    logging.test.ts            # queryLogs, listResourceTypes
    monitoring.test.ts         # queryTimeSeries, listMetricDescriptors
    tracing.test.ts            # listTraces, getTrace
    alerting.test.ts           # listAlertPolicies, listIncidents
  routes/
    health.test.ts             # GET /api/health
    logs.test.ts               # POST /api/logs/query
    metrics.test.ts            # POST /api/metrics/query, GET /api/metrics/descriptors
    traces.test.ts             # GET /api/traces, GET /api/traces/:traceId
    alerts.test.ts             # GET /api/alerts/policies, GET /api/alerts/incidents

client/src/__tests__/
  App.test.tsx                 # Root App component
  lib/
    api.test.ts                # fetchApi, all api methods
    utils.test.ts              # cn() utility
  hooks/
    useLogs.test.tsx           # useLogs mutation
    useMetrics.test.tsx        # useMetricsQuery, useMetricDescriptors
    useTraces.test.tsx         # useTraceList, useTraceDetail
    useAlerts.test.tsx         # useAlertPolicies, useIncidents
  components/
    Layout.test.tsx            # Sidebar, navigation
    TimeSeriesChart.test.tsx   # ECharts component
    ui/
      button.test.tsx          # Button component
      badge.test.tsx           # Badge component
  pages/
    LogsPage.test.tsx          # Logs page UI
    MetricsPage.test.tsx       # Metrics page UI
    TracesPage.test.tsx        # Traces page UI
    AlertsPage.test.tsx        # Alerts page UI
```

## Related Documentation

- [Architecture](./architecture.md) -- System overview
- [Server Guide](./server-guide.md) -- Backend patterns being tested
- [Client Guide](./client-guide.md) -- Frontend patterns being tested
