# API Reference

All API endpoints are served by the Express server on port 3001, prefixed with `/api`. In development, the Vite proxy forwards requests from port 5173 to 3001 transparently.

## Error Response Format

All endpoints return errors in the same shape:

```json
{
  "message": "Human-readable error description"
}
```

- Service-level errors (GCP API failures) return **500**.
- The health endpoint returns **503** on failure.
- The `message` field contains either the GCP API error message or `"Unknown error"` for non-Error exceptions.

---

## GET /api/health

Verifies GCP connectivity by querying the Cloud Resource Manager API for the current project.

**Route file**: `server/src/routes/health.ts`
**Service**: Calls `gcpFetch` directly (no separate service module).
**GCP API**: `GET https://cloudresourcemanager.googleapis.com/v1/projects/{projectId}`

### Response (200)

```json
{
  "status": "ok",
  "project": "my-gcp-project",
  "name": "My GCP Project"
}
```

### Response (503)

```json
{
  "status": "error",
  "message": "GCP API error 403: Permission denied"
}
```

### Example

```bash
curl http://localhost:3001/api/health
```

---

## POST /api/logs/query

Queries Cloud Logging entries with a filter expression, pagination, and ordering.

**Route file**: `server/src/routes/logs.ts`
**Service function**: `queryLogs(request)` in `server/src/services/logging.ts`
**GCP API**: `POST https://logging.googleapis.com/v2/entries:list`

### Request Body

| Field      | Type   | Required | Default            | Description                                     |
| ---------- | ------ | -------- | ------------------ | ----------------------------------------------- |
| `filter`   | string | Yes      |                    | Cloud Logging filter expression                 |
| `pageSize` | number | No       | 100                | Maximum entries per page                         |
| `orderBy`  | string | No       | `"timestamp desc"` | Sort order (`"timestamp desc"` or `"timestamp asc"`) |
| `pageToken`| string | No       |                    | Pagination token from a previous response        |

### Response (200) -- `LogQueryResponse`

```json
{
  "entries": [
    {
      "insertId": "abc123",
      "timestamp": "2024-01-15T10:30:00Z",
      "severity": "ERROR",
      "logName": "projects/my-project/logs/my-log",
      "resource": {
        "type": "gce_instance",
        "labels": { "instance_id": "1234567890" }
      },
      "textPayload": "Connection refused",
      "labels": { "env": "production" }
    }
  ],
  "nextPageToken": "CAESBgjQjbm..."
}
```

Entries may have either `textPayload` (string) or `jsonPayload` (object), or neither.

### How the Service Maps to the GCP API

The `queryLogs` service function constructs the following request body for the GCP Logging API:

```json
{
  "resourceNames": ["projects/{projectId}"],
  "filter": "<user-provided filter>",
  "pageSize": 100,
  "orderBy": "timestamp desc",
  "pageToken": "<if provided>"
}
```

The `resourceNames` field is populated automatically using the resolved project ID.

### Examples

```bash
# Basic query
curl -X POST http://localhost:3001/api/logs/query \
  -H "Content-Type: application/json" \
  -d '{"filter": "resource.type=\"gce_instance\" severity=\"ERROR\""}'

# With pagination
curl -X POST http://localhost:3001/api/logs/query \
  -H "Content-Type: application/json" \
  -d '{"filter": "severity=\"WARNING\"", "pageSize": 50, "pageToken": "CAESBgjQjbm..."}'

# Ascending order
curl -X POST http://localhost:3001/api/logs/query \
  -H "Content-Type: application/json" \
  -d '{"filter": "severity=\"INFO\"", "orderBy": "timestamp asc"}'
```

---

## POST /api/metrics/query

Queries Cloud Monitoring time series data for a specific metric over a time range, with optional aggregation.

**Route file**: `server/src/routes/metrics.ts`
**Service function**: `queryTimeSeries(request)` in `server/src/services/monitoring.ts`
**GCP API**: `GET https://monitoring.googleapis.com/v3/projects/{projectId}/timeSeries`

### Request Body

| Field                                  | Type     | Required | Description                                       |
| -------------------------------------- | -------- | -------- | ------------------------------------------------- |
| `filter`                               | string   | Yes      | Monitoring filter (e.g., `metric.type="..."`)     |
| `startTime`                            | string   | Yes      | ISO 8601 start time                               |
| `endTime`                              | string   | Yes      | ISO 8601 end time                                 |
| `aggregation.alignmentPeriod`          | string   | No       | Alignment period (e.g., `"60s"`, `"300s"`)        |
| `aggregation.perSeriesAligner`         | string   | No       | Aligner (e.g., `"ALIGN_MEAN"`, `"ALIGN_RATE"`)   |
| `aggregation.crossSeriesReducer`       | string   | No       | Reducer (e.g., `"REDUCE_SUM"`, `"REDUCE_MEAN"`)  |
| `aggregation.groupByFields`            | string[] | No       | Fields to group by when reducing                  |

### Response (200) -- `MetricsQueryResponse`

```json
{
  "timeSeries": [
    {
      "metric": {
        "type": "compute.googleapis.com/instance/cpu/utilization",
        "labels": { "instance_name": "my-vm" }
      },
      "resource": {
        "type": "gce_instance",
        "labels": { "project_id": "my-project", "instance_id": "123" }
      },
      "metricKind": "GAUGE",
      "valueType": "DOUBLE",
      "points": [
        {
          "interval": {
            "startTime": "2024-01-15T10:00:00Z",
            "endTime": "2024-01-15T10:01:00Z"
          },
          "value": { "doubleValue": 0.45 }
        }
      ]
    }
  ],
  "nextPageToken": null
}
```

### How the Service Maps to the GCP API

The `queryTimeSeries` service converts the request body into query parameters for the Monitoring API's GET endpoint:

```
GET /v3/projects/{projectId}/timeSeries
  ?filter=metric.type%3D%22...%22
  &interval.startTime=2024-01-15T10:00:00Z
  &interval.endTime=2024-01-15T11:00:00Z
  &aggregation.alignmentPeriod=60s
  &aggregation.perSeriesAligner=ALIGN_MEAN
```

### Examples

```bash
# Query CPU utilization for the last hour
curl -X POST http://localhost:3001/api/metrics/query \
  -H "Content-Type: application/json" \
  -d '{
    "filter": "metric.type=\"compute.googleapis.com/instance/cpu/utilization\"",
    "startTime": "2024-01-15T10:00:00Z",
    "endTime": "2024-01-15T11:00:00Z"
  }'

# With aggregation
curl -X POST http://localhost:3001/api/metrics/query \
  -H "Content-Type: application/json" \
  -d '{
    "filter": "metric.type=\"compute.googleapis.com/instance/cpu/utilization\"",
    "startTime": "2024-01-15T10:00:00Z",
    "endTime": "2024-01-15T11:00:00Z",
    "aggregation": {
      "alignmentPeriod": "300s",
      "perSeriesAligner": "ALIGN_MEAN"
    }
  }'
```

---

## GET /api/metrics/descriptors

Lists available metric descriptors from the project, optionally filtered.

**Route file**: `server/src/routes/metrics.ts`
**Service function**: `listMetricDescriptors(filter?)` in `server/src/services/monitoring.ts`
**GCP API**: `GET https://monitoring.googleapis.com/v3/projects/{projectId}/metricDescriptors`

### Query Parameters

| Parameter | Type   | Required | Description                                       |
| --------- | ------ | -------- | ------------------------------------------------- |
| `filter`  | string | No       | Monitoring filter to narrow the descriptor list   |

### Response (200) -- `MetricDescriptor[]`

```json
[
  {
    "name": "projects/my-project/metricDescriptors/compute.googleapis.com/instance/cpu/utilization",
    "type": "compute.googleapis.com/instance/cpu/utilization",
    "displayName": "CPU utilization",
    "description": "Fractional utilization of allocated CPU on the instance.",
    "metricKind": "GAUGE",
    "valueType": "DOUBLE",
    "unit": "1",
    "labels": [
      {
        "key": "instance_name",
        "valueType": "STRING",
        "description": "The name of the VM instance."
      }
    ]
  }
]
```

### Examples

```bash
# List all metric descriptors
curl http://localhost:3001/api/metrics/descriptors

# Filter to compute metrics
curl "http://localhost:3001/api/metrics/descriptors?filter=compute"
```

---

## GET /api/traces

Lists trace summaries with optional filtering by time range and filter expression.

**Route file**: `server/src/routes/traces.ts`
**Service function**: `listTraces(filter?, startTime?, endTime?)` in `server/src/services/tracing.ts`
**GCP API**: `GET https://cloudtrace.googleapis.com/v1/projects/{projectId}/traces`

### Query Parameters

| Parameter   | Type   | Required | Description                         |
| ----------- | ------ | -------- | ----------------------------------- |
| `filter`    | string | No       | Trace filter expression             |
| `startTime` | string | No       | ISO 8601 start time                 |
| `endTime`   | string | No       | ISO 8601 end time                   |

### Response (200) -- `TraceListResponse`

```json
{
  "traces": [
    {
      "traceId": "abcdef1234567890abcdef1234567890",
      "rootSpanName": "GET /api/users",
      "durationMs": 245,
      "startTime": "2024-01-15T10:30:00Z",
      "spanCount": 8
    }
  ],
  "nextPageToken": null
}
```

### How the Service Transforms the Data

The `listTraces` service fetches raw traces from the Cloud Trace v1 API with `view=ROOTSPAN` and transforms them into `TraceSummary` objects:

1. Requests traces with `view=ROOTSPAN` and `pageSize=50`.
2. For each trace, finds the root span (the span without a `parentSpanId`, or the first span as fallback).
3. Computes duration from the root span's `startTime` and `endTime`.
4. Returns a lightweight summary with `traceId`, `rootSpanName`, `durationMs`, `startTime`, and `spanCount`.

### Why Cloud Trace v1 (Not v2)

Cloud Trace v2 is a **write-only** API designed for ingesting trace data. The v1 API is the correct API for **reading** traces. This is a common point of confusion with the GCP Trace APIs.

### Examples

```bash
# List recent traces
curl "http://localhost:3001/api/traces?startTime=2024-01-15T10:00:00Z&endTime=2024-01-15T11:00:00Z"

# With filter
curl "http://localhost:3001/api/traces?filter=span:myspan&startTime=2024-01-15T10:00:00Z&endTime=2024-01-15T11:00:00Z"
```

---

## GET /api/traces/:traceId

Retrieves the full detail of a single trace, including all its spans.

**Route file**: `server/src/routes/traces.ts`
**Service function**: `getTrace(traceId)` in `server/src/services/tracing.ts`
**GCP API**: `GET https://cloudtrace.googleapis.com/v1/projects/{projectId}/traces/{traceId}`

### URL Parameters

| Parameter | Type   | Required | Description                     |
| --------- | ------ | -------- | ------------------------------- |
| `traceId` | string | Yes      | The 128-bit hex trace identifier|

### Response (200) -- `TraceDetailResponse`

```json
{
  "traceId": "abcdef1234567890abcdef1234567890",
  "spans": [
    {
      "spanId": "1234567890",
      "name": "GET /api/users",
      "startTime": "2024-01-15T10:30:00.000Z",
      "endTime": "2024-01-15T10:30:00.245Z",
      "kind": "RPC_SERVER",
      "labels": { "http.method": "GET" }
    },
    {
      "spanId": "1234567891",
      "name": "SELECT * FROM users",
      "startTime": "2024-01-15T10:30:00.050Z",
      "endTime": "2024-01-15T10:30:00.200Z",
      "parentSpanId": "1234567890",
      "labels": { "db.type": "postgresql" }
    }
  ]
}
```

### Example

```bash
curl http://localhost:3001/api/traces/abcdef1234567890abcdef1234567890
```

---

## GET /api/alerts/policies

Lists all alert policies configured in the GCP project.

**Route file**: `server/src/routes/alerts.ts`
**Service function**: `listAlertPolicies()` in `server/src/services/alerting.ts`
**GCP API**: `GET https://monitoring.googleapis.com/v3/projects/{projectId}/alertPolicies`

### Response (200) -- `AlertPolicy[]`

```json
[
  {
    "name": "projects/my-project/alertPolicies/12345",
    "displayName": "High CPU Usage",
    "enabled": { "value": true },
    "conditions": [
      {
        "displayName": "CPU > 80%",
        "name": "projects/my-project/alertPolicies/12345/conditions/67890",
        "conditionThreshold": {
          "filter": "metric.type=\"compute.googleapis.com/instance/cpu/utilization\"",
          "comparison": "COMPARISON_GT",
          "thresholdValue": 0.8,
          "duration": "60s"
        }
      }
    ],
    "combiner": "OR",
    "creationRecord": {
      "mutateTime": "2024-01-01T00:00:00Z",
      "mutatedBy": "user@example.com"
    }
  }
]
```

### Example

```bash
curl http://localhost:3001/api/alerts/policies
```

---

## GET /api/alerts/incidents

Lists incidents from Cloud Monitoring. This is a **best-effort** endpoint -- it returns an empty array if the incidents API is unavailable.

**Route file**: `server/src/routes/alerts.ts`
**Service function**: `listIncidents()` in `server/src/services/alerting.ts`
**GCP API**: `GET https://monitoring.googleapis.com/v3/projects/{projectId}/incidents`

### Response (200) -- `Incident[]`

```json
[
  {
    "name": "projects/my-project/incidents/abc123",
    "state": "OPEN",
    "startedAt": "2024-01-15T10:30:00Z",
    "policyName": "projects/my-project/alertPolicies/12345",
    "summary": "CPU usage exceeded 80% for instance my-vm",
    "resourceName": "projects/my-project/instances/my-vm"
  }
]
```

### Why Best-Effort

The GCP Monitoring API does not expose a stable public REST endpoint for incidents in all project configurations. The `listIncidents` service catches any errors and returns an empty array instead of failing. This means the incidents table in the UI may be empty even when incidents exist.

### Example

```bash
curl http://localhost:3001/api/alerts/incidents
```

---

## Route-to-Service-to-GCP Mapping

| Lumen Endpoint              | Service Function          | GCP REST API Endpoint                                              |
| --------------------------- | ------------------------- | ------------------------------------------------------------------ |
| `GET /api/health`           | (inline in route)         | `GET cloudresourcemanager.googleapis.com/v1/projects/{id}`         |
| `POST /api/logs/query`      | `queryLogs()`             | `POST logging.googleapis.com/v2/entries:list`                      |
| `POST /api/metrics/query`   | `queryTimeSeries()`       | `GET monitoring.googleapis.com/v3/projects/{id}/timeSeries`        |
| `GET /api/metrics/descriptors` | `listMetricDescriptors()` | `GET monitoring.googleapis.com/v3/projects/{id}/metricDescriptors` |
| `GET /api/traces`           | `listTraces()`            | `GET cloudtrace.googleapis.com/v1/projects/{id}/traces`            |
| `GET /api/traces/:traceId`  | `getTrace()`              | `GET cloudtrace.googleapis.com/v1/projects/{id}/traces/{traceId}`  |
| `GET /api/alerts/policies`  | `listAlertPolicies()`     | `GET monitoring.googleapis.com/v3/projects/{id}/alertPolicies`     |
| `GET /api/alerts/incidents` | `listIncidents()`         | `GET monitoring.googleapis.com/v3/projects/{id}/incidents`         |

## Pagination

GCP APIs use `nextPageToken` for pagination. The server currently returns pagination tokens in responses but does not automatically fetch all pages for most endpoints. The `gcpFetchPaginated` utility exists for cases where full pagination is needed:

```typescript
const allItems = await gcpFetchPaginated<T>(url, "resultsKey", options);
```

This utility follows `nextPageToken` across all pages and concatenates results into a single array. It handles pagination differently for GET requests (token in query params) and POST requests (token in request body).

## Related Documentation

- [Architecture](./architecture.md) -- System overview and data flow
- [Server Guide](./server-guide.md) -- How to add new endpoints
- [Shared Types](./shared-types.md) -- Type definitions for all request/response shapes
- [GCP Authentication](./gcp-authentication.md) -- How authentication works
