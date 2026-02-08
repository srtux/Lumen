/**
 * Client-side API module. Provides typed fetch wrappers for all Lumen
 * server endpoints. All requests are proxied through the Vite dev server
 * to the Express API at /api/*.
 */
import type {
  LogQueryRequest,
  LogQueryResponse,
  MetricsQueryRequest,
  MetricsQueryResponse,
  MetricDescriptor,
  TraceListResponse,
  TraceDetailResponse,
  AlertPolicy,
  Incident,
} from "../../../shared/types/index.js";

/**
 * Generic fetch wrapper that adds JSON headers and standardized error handling.
 * @param url - The API endpoint URL to call.
 * @param options - Optional fetch configuration (method, body, etc.).
 * @returns The parsed JSON response typed as T.
 * @throws {Error} If the response is not OK, with the server's error message.
 */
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

/**
 * Typed API client object with methods for all Lumen server endpoints.
 * Organized by resource type: health, logs, metrics, traces, and alerts.
 */
export const api = {
  health: () => fetchApi<{ status: string; project: string }>("/api/health"),

  logs: {
    query: (request: LogQueryRequest) =>
      fetchApi<LogQueryResponse>("/api/logs/query", {
        method: "POST",
        body: JSON.stringify(request),
      }),
  },

  metrics: {
    query: (request: MetricsQueryRequest) =>
      fetchApi<MetricsQueryResponse>("/api/metrics/query", {
        method: "POST",
        body: JSON.stringify(request),
      }),
    descriptors: (filter?: string) => {
      const params = filter ? `?filter=${encodeURIComponent(filter)}` : "";
      return fetchApi<MetricDescriptor[]>(`/api/metrics/descriptors${params}`);
    },
  },

  traces: {
    list: (params: { filter?: string; startTime?: string; endTime?: string }) => {
      const searchParams = new URLSearchParams();
      if (params.filter) searchParams.set("filter", params.filter);
      if (params.startTime) searchParams.set("startTime", params.startTime);
      if (params.endTime) searchParams.set("endTime", params.endTime);
      const query = searchParams.toString();
      return fetchApi<TraceListResponse>(`/api/traces${query ? `?${query}` : ""}`);
    },
    get: (traceId: string) => fetchApi<TraceDetailResponse>(`/api/traces/${traceId}`),
  },

  alerts: {
    policies: () => fetchApi<AlertPolicy[]>("/api/alerts/policies"),
    incidents: () => fetchApi<Incident[]>("/api/alerts/incidents"),
  },
};
