# Type System Reference

The `shared/types/` directory is the single source of truth for all TypeScript interfaces used by both the server and the client. This ensures that API request bodies, response shapes, and data models are consistent across the full stack.

## Why Shared Types

In a monorepo with separate client and server packages, types can easily drift apart. Defining types once in a shared location provides several benefits:

1. **Single source of truth**: When a GCP response shape changes, you update one file, and both sides pick up the change.
2. **Compile-time safety**: If the server returns a `LogQueryResponse`, the client can import the same type and TypeScript verifies that it handles all fields correctly.
3. **No code duplication**: No need to maintain parallel type definitions in `server/` and `client/`.
4. **Documentation**: The shared types serve as a contract between the API server and the UI, documenting exactly what data flows between them.

## Import Patterns

Both the server and client import from shared types using relative paths. There is no npm package or path alias for the shared directory.

### From Server Code

```typescript
// server/src/services/logging.ts
import type { LogEntry, LogQueryRequest, LogQueryResponse } from "../../../shared/types/index.js";
```

The path `../../../shared/types/index.js` resolves from `server/src/services/` up to the project root and into `shared/types/`.

### From Client Code

```typescript
// client/src/lib/api.ts
import type { LogQueryRequest, LogQueryResponse } from "../../../shared/types/index.js";
```

The path resolves from `client/src/lib/` up to the project root and into `shared/types/`.

### From Client Hooks

```typescript
// client/src/hooks/useLogs.ts
import type { LogQueryRequest } from "../../../shared/types/index.js";
```

### From Client Pages

```typescript
// client/src/pages/LogsPage.tsx
import type { TimeRangePreset } from "../../../shared/types/index.js";
```

### Why Not a Path Alias?

The server does not use path aliases (no `@/` equivalent). Using relative paths keeps the imports explicit and avoids needing additional configuration in the server's TypeScript and build setup. The client's `@/` alias only maps to `client/src/`, so it cannot reach `shared/`.

### Why `.js` Extensions?

TypeScript's ESM module resolution requires the **output** file extension in imports, not the source extension. Since the project targets ESM (`"type": "module"` in package.json), imports use `.js` even though the source files are `.ts`. This is a TypeScript requirement, not a Lumen-specific convention.

## Barrel Re-Export

All types are re-exported from a single barrel file:

**`shared/types/index.ts`**:

```typescript
export * from "./common.js";
export * from "./logs.js";
export * from "./metrics.js";
export * from "./traces.js";
export * from "./alerts.js";
```

Always import from `shared/types/index.js` rather than individual files. This keeps imports clean and allows reorganization of the internal files without updating every import site.

## Type Files

### common.ts -- Base Types

Contains foundational types used across multiple domains.

```typescript
/** ISO 8601 time interval. Used by metrics and traces. */
interface TimeInterval {
  startTime: string;
  endTime: string;
}

/** Standard GCP API error shape. */
interface GcpError {
  code: number;
  message: string;
  status: string;     // e.g., "NOT_FOUND", "PERMISSION_DENIED"
}

/** Generic wrapper for paginated GCP responses. */
interface PaginatedResponse<T> {
  data: T[];
  nextPageToken?: string;
}

/** Preset time ranges for the UI time range selector. */
type TimeRangePreset = "1h" | "6h" | "24h" | "7d";
```

**Where used**:
- `TimeInterval`: Used by `TimeSeriesPoint` (metrics) and `Span` (traces)
- `GcpError`: Currently a structural type only (not directly used in code, but documents the GCP error format)
- `PaginatedResponse<T>`: Generic pagination type (can be used by any paginated endpoint)
- `TimeRangePreset`: Used by `LogsPage`, `MetricsPage`, and `TracesPage` for the time range dropdown

### logs.ts -- Cloud Logging Types

Maps to the [Cloud Logging v2 API](https://cloud.google.com/logging/docs/reference/v2/rest).

```typescript
interface LogEntry {
  insertId: string;              // Unique deduplication ID
  timestamp: string;             // ISO 8601
  severity: string;              // "INFO", "WARNING", "ERROR", etc.
  logName: string;               // "projects/{id}/logs/{name}"
  resource: {
    type: string;                // "gce_instance", "gae_app", etc.
    labels: Record<string, string>;
  };
  textPayload?: string;          // Present for simple text logs
  jsonPayload?: Record<string, unknown>; // Present for structured logs
  labels?: Record<string, string>;
}

interface LogQueryRequest {
  filter: string;                // Cloud Logging filter syntax
  pageSize?: number;             // Default: 100
  orderBy?: string;              // Default: "timestamp desc"
  pageToken?: string;            // For pagination
}

interface LogQueryResponse {
  entries: LogEntry[];
  nextPageToken?: string;
}
```

**GCP API mapping**: `LogEntry` maps to the [LogEntry resource](https://cloud.google.com/logging/docs/reference/v2/rest/v2/LogEntry). Not all fields from the GCP response are included -- only those used by the UI.

### metrics.ts -- Cloud Monitoring Types

Maps to the [Cloud Monitoring v3 API](https://cloud.google.com/monitoring/api/ref_v3/rest).

```typescript
interface MetricDescriptor {
  name: string;                  // Full resource name
  type: string;                  // e.g., "compute.googleapis.com/instance/cpu/utilization"
  displayName: string;
  description: string;
  metricKind: string;            // "GAUGE", "DELTA", "CUMULATIVE"
  valueType: string;             // "DOUBLE", "INT64", "BOOL"
  unit: string;                  // e.g., "s", "By", "1"
  labels?: Array<{
    key: string;
    valueType: string;
    description: string;
  }>;
}

interface TimeSeriesPoint {
  interval: TimeInterval;        // From common.ts
  value: {
    doubleValue?: number;
    int64Value?: string;         // String to avoid JS precision loss
    boolValue?: boolean;
  };
}

interface TimeSeries {
  metric: {
    type: string;
    labels: Record<string, string>;
  };
  resource: {
    type: string;
    labels: Record<string, string>;
  };
  metricKind: string;
  valueType: string;
  points: TimeSeriesPoint[];     // Most recent first
}

interface MetricsQueryRequest {
  filter: string;                // Monitoring filter syntax
  startTime: string;             // ISO 8601
  endTime: string;               // ISO 8601
  aggregation?: {
    alignmentPeriod: string;     // e.g., "60s"
    perSeriesAligner: string;    // e.g., "ALIGN_MEAN"
    crossSeriesReducer?: string; // e.g., "REDUCE_SUM"
    groupByFields?: string[];
  };
}

interface MetricsQueryResponse {
  timeSeries: TimeSeries[];
  nextPageToken?: string;
}
```

**GCP API mapping**: `TimeSeries` maps to the [TimeSeries resource](https://cloud.google.com/monitoring/api/ref_v3/rest/v3/projects.timeSeries). The `value` field in `TimeSeriesPoint` uses a simplified union instead of the full `TypedValue` from the GCP API.

### traces.ts -- Cloud Trace Types

Maps to the [Cloud Trace v1 API](https://cloud.google.com/trace/docs/reference/v1/rest).

```typescript
interface Span {
  spanId: string;
  name: string;                  // Operation name
  startTime: string;             // ISO 8601
  endTime: string;               // ISO 8601
  parentSpanId?: string;         // Absent for root spans
  kind?: string;                 // "RPC_CLIENT", "RPC_SERVER"
  labels?: Record<string, string>;
}

interface Trace {
  projectId: string;
  traceId: string;               // 128-bit hex string
  spans: Span[];
}

interface TraceSummary {
  traceId: string;
  rootSpanName: string;          // Derived from root span
  durationMs: number;            // Computed from root span times
  startTime: string;             // From root span
  spanCount: number;             // Total spans in trace
}

interface TraceListResponse {
  traces: TraceSummary[];        // Note: TraceSummary, not Trace
  nextPageToken?: string;
}

interface TraceDetailResponse {
  traceId: string;
  spans: Span[];                 // All spans for this trace
}
```

**Important distinction**: `Trace` is the raw GCP API shape. `TraceSummary` is a Lumen-specific type created by the `listTraces` service to provide lightweight summaries for the trace list. The transformation happens in `server/src/services/tracing.ts`.

**GCP API mapping**: `Span` maps to the [TraceSpan resource](https://cloud.google.com/trace/docs/reference/v1/rest/v1/projects.traces#TraceSpan). `Trace` maps to the [Trace resource](https://cloud.google.com/trace/docs/reference/v1/rest/v1/projects.traces#Trace).

### alerts.ts -- Cloud Alerting Types

Maps to the [Cloud Monitoring Alerting API](https://cloud.google.com/monitoring/api/ref_v3/rest/v3/projects.alertPolicies).

```typescript
interface AlertCondition {
  displayName: string;
  name: string;                  // Full resource name
  conditionThreshold?: {
    filter: string;
    comparison: string;          // "COMPARISON_GT", "COMPARISON_LT"
    thresholdValue: number;
    duration: string;            // e.g., "60s"
  };
  conditionAbsent?: {
    filter: string;
    duration: string;            // e.g., "300s"
  };
}

interface AlertPolicy {
  name: string;                  // Full resource name
  displayName: string;
  enabled: { value: boolean };   // Wrapped boolean (GCP convention)
  conditions: AlertCondition[];
  combiner: string;              // "OR", "AND"
  creationRecord?: {
    mutateTime: string;
    mutatedBy: string;
  };
  mutationRecord?: {
    mutateTime: string;
    mutatedBy: string;
  };
}

interface Incident {
  name: string;                  // Full resource name
  state: string;                 // "OPEN", "CLOSED"
  startedAt: string;             // ISO 8601
  endedAt?: string;              // ISO 8601, absent if still open
  policyName: string;            // References the alert policy
  summary?: string;
  resourceName?: string;
}
```

**Note on `enabled`**: GCP wraps the boolean in `{ value: boolean }` rather than using a plain boolean. This is a GCP API convention for nullable booleans (a `BoolValue` wrapper). The Lumen type preserves this structure.

## How Types Map to GCP API Response Shapes

The shared types are a **subset** of the full GCP API response shapes. Only fields that the Lumen UI actually uses are included. This keeps the types focused and avoids importing unused complexity.

| Shared Type        | GCP API Resource                                                  | Omitted Fields (examples)                       |
| ------------------ | ----------------------------------------------------------------- | ------------------------------------------------ |
| `LogEntry`         | Cloud Logging `LogEntry`                                          | `protoPayload`, `httpRequest`, `operation`, `trace` |
| `MetricDescriptor` | Cloud Monitoring `MetricDescriptor`                               | `launchStage`, `metadata`, `monitoredResourceTypes` |
| `TimeSeries`       | Cloud Monitoring `TimeSeries`                                     | `metadata`, unit-specific value types             |
| `Span`             | Cloud Trace v1 `TraceSpan`                                        | `stackTrace`, `status`, `timeEvents`              |
| `AlertPolicy`      | Cloud Monitoring `AlertPolicy`                                    | `notificationChannels`, `documentation`, `validity` |
| `Incident`         | Cloud Monitoring `Incident` (not publicly documented in all cases)| --                                                |

## Adding New Types

### Step 1: Create or Extend a Type File

If the new types belong to an existing domain (logs, metrics, traces, alerts), add them to the corresponding file. For a new domain, create a new file:

```typescript
// shared/types/new-domain.ts

/** Description of the new type. */
export interface NewThing {
  /** Field description. */
  id: string;
  /** Field description. */
  name: string;
}

/** Request parameters for querying new things. */
export interface NewThingQueryRequest {
  filter?: string;
}

/** Response from a new things query. */
export interface NewThingQueryResponse {
  things: NewThing[];
  nextPageToken?: string;
}
```

### Step 2: Add to the Barrel Export

Update `shared/types/index.ts`:

```typescript
export * from "./common.js";
export * from "./logs.js";
export * from "./metrics.js";
export * from "./traces.js";
export * from "./alerts.js";
export * from "./new-domain.js";
```

### Step 3: Use in Server and Client

Server service:
```typescript
import type { NewThing, NewThingQueryResponse } from "../../../shared/types/index.js";
```

Client API:
```typescript
import type { NewThingQueryRequest, NewThingQueryResponse } from "../../../shared/types/index.js";
```

### Guidelines for Type Design

1. **Document every field** with JSDoc comments. These serve as inline documentation for developers.
2. **Use `string` for timestamps** -- always ISO 8601 format. Do not use `Date` objects in API types.
3. **Use `string` for large integers** (e.g., `int64Value`) -- JavaScript `number` loses precision beyond 2^53.
4. **Make fields optional with `?`** when the GCP API may omit them.
5. **Match GCP field names exactly** unless there is a good reason to rename. This makes it easier to cross-reference with GCP documentation.
6. **Include only fields the UI uses**. Do not add every field from the GCP API spec.

## Related Documentation

- [Architecture](./architecture.md) -- Where shared types fit in the system
- [API Reference](./api-reference.md) -- How types map to API endpoints
- [Server Guide](./server-guide.md) -- How services use these types
- [Client Guide](./client-guide.md) -- How hooks and pages use these types
