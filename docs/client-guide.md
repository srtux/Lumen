# Frontend Development Guide

The Lumen client is a React 19 single-page application built with Vite 6, TypeScript, Tailwind CSS 3, and shadcn/ui. It uses TanStack Query for server state management and React Router v6 for navigation.

## Project Setup

### Key Technologies

| Technology          | Version | Purpose                                |
| ------------------- | ------- | -------------------------------------- |
| Vite                | 6.x     | Build tool, dev server, proxy          |
| React               | 19.x    | UI framework                           |
| TypeScript           | 5.7+    | Type safety                            |
| TanStack Query       | 5.x     | Server state (queries and mutations)   |
| React Router DOM     | 6.x     | Client-side routing                    |
| Tailwind CSS         | 3.x     | Utility-first CSS                      |
| ECharts              | 5.x     | Time series charting                   |
| shadcn/ui (Radix)    | --      | Accessible UI components               |
| Lucide React         | --      | Icon library                           |

### Path Alias

The `@/` alias is configured to map to `client/src/`:

**`client/tsconfig.json`**:
```json
{
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"] }
  }
}
```

**`client/vite.config.ts`**:
```typescript
resolve: {
  alias: {
    "@": path.resolve(__dirname, "./src"),
  },
},
```

Use `@/` imports throughout the client code:

```typescript
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useLogs } from "@/hooks/useLogs";
```

## TanStack Query Patterns

The codebase uses two TanStack Query patterns, chosen based on when data should be fetched.

### useQuery -- Auto-Fetch on Mount

Use `useQuery` when data should load automatically when the component mounts (e.g., dropdown options, dashboard data that does not require user input).

```typescript
// hooks/useAlerts.ts
export function useAlertPolicies() {
  return useQuery({
    queryKey: ["alertPolicies"],
    queryFn: () => api.alerts.policies(),
  });
}
```

**Currently used for**:
- `useMetricDescriptors()` -- populates the metric type dropdown
- `useAlertPolicies()` -- loads alert policies on page mount
- `useIncidents()` -- loads incidents on page mount

**In components**:
```typescript
const { data, isLoading, error } = useAlertPolicies();
```

### useMutation -- User-Triggered Fetch

Use `useMutation` when the fetch should only happen in response to a user action (e.g., clicking a "Query" button). The user provides parameters before the request fires.

```typescript
// hooks/useLogs.ts
export function useLogs() {
  return useMutation({
    mutationFn: (request: LogQueryRequest) => api.logs.query(request),
  });
}
```

**Currently used for**:
- `useLogs()` -- user submits a log filter
- `useMetricsQuery()` -- user selects a metric and time range
- `useTraceList()` -- user searches for traces
- `useTraceDetail()` -- user clicks a trace to view details

**In components**:
```typescript
const { mutate, data, isPending, error } = useLogs();

const handleQuery = () => {
  mutate({ filter: fullFilter, pageSize: 100, orderBy: "timestamp desc" });
};
```

### QueryClient Configuration

The QueryClient is created in `App.tsx` with these defaults:

```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,       // Data is fresh for 30 seconds
      retry: 1,                // Retry failed requests once
      refetchOnWindowFocus: false, // Don't refetch when tab regains focus
    },
  },
});
```

These defaults apply to all `useQuery` hooks. Mutations do not use `staleTime` or `retry` by default.

### When to Use Which

| Scenario | Pattern | Reason |
|---|---|---|
| Data needed immediately | `useQuery` | Auto-fetches on mount, caches result |
| User provides parameters | `useMutation` | User controls when the request fires |
| Dropdown/select options | `useQuery` | Needed before user interaction |
| Search/filter results | `useMutation` | Depends on user input |

## Adding a New Page

Follow these steps to add a new page to the application:

### Step 1: Define Shared Types

Add types to `shared/types/` if the page communicates with new API endpoints. See [Shared Types](./shared-types.md).

### Step 2: Add an API Client Method

Add a new method to the `api` object in `client/src/lib/api.ts`:

```typescript
export const api = {
  // ... existing methods ...

  newResource: {
    list: () => fetchApi<NewResourceResponse>("/api/new-resource"),
    get: (id: string) => fetchApi<NewResourceDetail>(`/api/new-resource/${id}`),
  },
};
```

### Step 3: Create a Hook

Create `client/src/hooks/useNewResource.ts`:

```typescript
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useNewResourceList() {
  return useQuery({
    queryKey: ["newResource"],
    queryFn: () => api.newResource.list(),
  });
}
```

### Step 4: Create the Page Component

Create `client/src/pages/NewResourcePage.tsx`:

```typescript
import { useNewResourceList } from "@/hooks/useNewResource";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function NewResourcePage() {
  const { data, isLoading, error } = useNewResourceList();

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">New Resource</h2>

      {isLoading && <Skeleton className="h-40 w-full" />}

      {error && (
        <Card className="p-4 border-critical/50">
          <p className="text-critical text-sm">{error.message}</p>
        </Card>
      )}

      {data && (
        {/* Render data */}
      )}
    </div>
  );
}
```

### Step 5: Add Route

In `client/src/App.tsx`, add the route inside the Layout children:

```typescript
import { NewResourcePage } from "@/pages/NewResourcePage";

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      // ... existing routes ...
      { path: "new-resource", element: <NewResourcePage /> },
    ],
  },
]);
```

### Step 6: Add Navigation

In `client/src/components/Layout.tsx`, add a nav item:

```typescript
import { SomeIcon } from "lucide-react";

const navItems = [
  // ... existing items ...
  { to: "/new-resource", label: "New Resource", icon: SomeIcon },
];
```

### Step 7: Write Tests

Create test files in `client/src/__tests__/` mirroring the source structure. See [Testing Guide](./testing-guide.md).

## Adding a New Hook

Hooks live in `client/src/hooks/` and wrap the API client with TanStack Query.

### Pattern for Mutation Hooks

```typescript
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { SomeRequest } from "../../../shared/types/index.js";

export function useSomeMutation() {
  return useMutation({
    mutationFn: (request: SomeRequest) => api.some.action(request),
  });
}
```

### Pattern for Query Hooks

```typescript
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function useSomeQuery() {
  return useQuery({
    queryKey: ["uniqueKeyForCache"],
    queryFn: () => api.some.list(),
  });
}
```

**Important**: The `queryKey` must be unique across all hooks. Use descriptive, stable strings.

## The api.ts Client

The `client/src/lib/api.ts` module provides all server communication.

### fetchApi\<T\>()

The private `fetchApi` function is a thin wrapper around `fetch`:

```typescript
async function fetchApi<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!response.ok) {
    const error = (await response.json().catch(() => ({
      message: response.statusText,
    }))) as { message: string };
    throw new Error(error.message || response.statusText);
  }

  return response.json() as Promise<T>;
}
```

Key behaviors:
- Always sets `Content-Type: application/json`.
- On non-OK responses, attempts to parse the JSON error body for a `message` field.
- Falls back to `statusText` if JSON parsing fails.
- Returns a typed `Promise<T>`.

### Adding a New API Endpoint

Add a new method to the `api` object:

```typescript
export const api = {
  // ... existing ...
  newEndpoint: {
    list: (params: { filter?: string }) => {
      const searchParams = new URLSearchParams();
      if (params.filter) searchParams.set("filter", params.filter);
      const query = searchParams.toString();
      return fetchApi<SomeResponse>(`/api/new-endpoint${query ? `?${query}` : ""}`);
    },
    create: (body: CreateRequest) =>
      fetchApi<CreateResponse>("/api/new-endpoint", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },
};
```

## shadcn/ui Component Usage

shadcn/ui components are in `client/src/components/ui/`. They are not installed via npm -- they are copied source files that you own and can modify.

### Available Components

| Component  | File           | Import Example                                    |
| ---------- | -------------- | ------------------------------------------------- |
| Button     | `ui/button.tsx`| `import { Button } from "@/components/ui/button"` |
| Input      | `ui/input.tsx` | `import { Input } from "@/components/ui/input"`   |
| Textarea   | `ui/textarea.tsx` | `import { Textarea } from "@/components/ui/textarea"` |
| Table      | `ui/table.tsx` | `import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"` |
| Select     | `ui/select.tsx`| `import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from "@/components/ui/select"` |
| Skeleton   | `ui/skeleton.tsx` | `import { Skeleton } from "@/components/ui/skeleton"` |
| Card       | `ui/card.tsx`  | `import { Card } from "@/components/ui/card"`     |
| Badge      | `ui/badge.tsx` | `import { Badge } from "@/components/ui/badge"`   |

### Adding New shadcn/ui Components

Use the shadcn CLI (configured via `client/components.json`):

```bash
cd client
npx shadcn@latest add dialog
```

This generates the component file in `src/components/ui/`. The component uses the project's CSS variables and `cn()` utility automatically.

### Common Usage Patterns

**Loading states** use Skeleton:
```tsx
{isLoading && <Skeleton className="h-40 w-full" />}
```

**Error states** use Card with critical border:
```tsx
{error && (
  <Card className="p-4 border-critical/50">
    <p className="text-critical text-sm">{error.message}</p>
  </Card>
)}
```

**Empty states** use muted text:
```tsx
{data && data.length === 0 && (
  <p className="text-muted-foreground text-sm">No results found.</p>
)}
```

## TimeSeriesChart (ECharts Integration)

The `TimeSeriesChart` component (`client/src/components/TimeSeriesChart.tsx`) wraps ECharts for rendering time series data.

### Tree-Shaken Imports

ECharts is imported selectively to minimize bundle size:

```typescript
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent, LegendComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);
```

Only the line chart, grid, tooltip, legend, and canvas renderer are included. If you need bar charts, pie charts, or other features, import them explicitly and add them to `echarts.use()`.

### Usage

```tsx
import { TimeSeriesChart } from "@/components/TimeSeriesChart";

<TimeSeriesChart
  option={{
    tooltip: { trigger: "axis" },
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: [
      {
        name: "CPU",
        type: "line",
        smooth: true,
        data: [[timestamp, value], ...],
      },
    ],
    grid: { left: 60, right: 20, top: 20, bottom: 40 },
  }}
  height="400px"
/>
```

### Key Behaviors

- **Dark theme**: Initialized with `echarts.init(element, "dark")`.
- **Responsive**: Listens for `window.resize` events and calls `chart.resize()`.
- **Declarative updates**: When the `option` prop changes, `setOption(option, true)` is called (the `true` parameter means "replace all options, don't merge").
- **Cleanup**: The chart instance is disposed and the resize listener is removed on unmount.

## Tailwind CSS and Theming

### CSS Variable System

Colors are defined as HSL CSS variables in `client/src/index.css`, with separate values for light and dark mode:

```css
:root {
  --background: 0 0% 100%;
  --foreground: 0 0% 3.9%;
  /* ... */
}

.dark {
  --background: 0 0% 3.9%;
  --foreground: 0 0% 98%;
  /* ... */
}
```

Tailwind maps these variables to utility classes in `tailwind.config.ts`:

```typescript
colors: {
  background: "hsl(var(--background))",
  foreground: "hsl(var(--foreground))",
  // ...
}
```

### Status Colors

Four status colors are defined as direct hex values (not CSS variables):

```typescript
// tailwind.config.ts
colors: {
  healthy: "#22c55e",   // Green -- success, enabled
  degraded: "#f59e0b",  // Amber -- warnings
  critical: "#ef4444",  // Red -- errors, critical severity
  trace: "#a855f7",     // Purple -- trace IDs and span kinds
}
```

Usage in components:

```tsx
<span className="text-healthy">Enabled</span>
<span className="text-degraded">WARNING</span>
<span className="text-critical">ERROR</span>
<span className="text-trace">{traceId}</span>
```

### Dark Mode

Dark mode is enabled by default. The `<html>` element in `client/index.html` has `class="dark"`:

```html
<html lang="en" class="dark">
```

Tailwind is configured for class-based dark mode:

```typescript
// tailwind.config.ts
darkMode: ["class"],
```

There is currently no toggle to switch between light and dark mode. The application is designed dark-mode-first.

### Font

JetBrains Mono is loaded from Google Fonts in `index.html` and configured as the monospace font in Tailwind:

```typescript
// tailwind.config.ts
fontFamily: {
  mono: ["JetBrains Mono", "monospace"],
},
```

The `<body>` has `class="font-mono antialiased"`, making JetBrains Mono the default font for the entire application.

## Layout and Routing

### React Router v6

The application uses `createBrowserRouter` with a single layout route:

```typescript
const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/logs" replace /> },
      { path: "logs", element: <LogsPage /> },
      { path: "metrics", element: <MetricsPage /> },
      { path: "traces", element: <TracesPage /> },
      { path: "alerts", element: <AlertsPage /> },
    ],
  },
]);
```

The root path (`/`) redirects to `/logs`.

### Layout Component

The `Layout` component renders:
- A **fixed sidebar** (56 units wide) with the Lumen branding and navigation links
- A **main content area** that scrolls independently and displays the active page via `<Outlet />`

Navigation uses `NavLink` from React Router, which automatically applies an active class when the link matches the current route.

The sidebar icons come from `lucide-react`:
- Logs: `ScrollText`
- Metrics: `BarChart3`
- Traces: `Route`
- Alerts: `Bell`

## Related Documentation

- [Architecture](./architecture.md) -- System overview
- [Server Guide](./server-guide.md) -- Backend development
- [Testing Guide](./testing-guide.md) -- How to write client tests
- [Shared Types](./shared-types.md) -- Type definitions
