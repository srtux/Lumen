/**
 * Cloud Trace service module. Wraps the GCP Cloud Trace REST API v1
 * to provide trace listing and detail retrieval. Uses the v1 read API
 * since v2 is write-only.
 */
import { gcpFetch, getProjectId } from "../lib/gcp-client.js";
import type {
  Trace,
  TraceSummary,
  TraceListResponse,
  TraceDetailResponse,
} from "../../../shared/types/index.js";

const TRACE_API = "https://cloudtrace.googleapis.com/v1";

/**
 * Lists traces with their root span summaries, optionally filtered by time range and filter expression.
 * Transforms raw GCP trace data into {@link TraceSummary} objects for efficient list rendering.
 * @param filter - Optional trace filter expression.
 * @param startTime - Optional ISO 8601 start time to bound the query.
 * @param endTime - Optional ISO 8601 end time to bound the query.
 * @returns A paginated list of trace summaries.
 * @throws {Error} If the GCP API call fails.
 */
export async function listTraces(
  filter?: string,
  startTime?: string,
  endTime?: string
): Promise<TraceListResponse> {
  const projectId = await getProjectId();
  const params: Record<string, string> = {
    view: "ROOTSPAN",
    pageSize: "50",
  };
  if (filter) params.filter = filter;
  if (startTime) params.startTime = startTime;
  if (endTime) params.endTime = endTime;

  const response = await gcpFetch<{
    traces?: Trace[];
    nextPageToken?: string;
  }>(`${TRACE_API}/projects/${projectId}/traces`, { params });

  const traces: TraceSummary[] = (response.traces ?? []).map((trace) => {
    const rootSpan = trace.spans.find((s) => !s.parentSpanId) ?? trace.spans.at(0);
    const startMs = rootSpan ? new Date(rootSpan.startTime).getTime() : 0;
    const endMs = rootSpan ? new Date(rootSpan.endTime).getTime() : 0;

    return {
      traceId: trace.traceId,
      rootSpanName: rootSpan?.name ?? "unknown",
      durationMs: endMs - startMs,
      startTime: rootSpan?.startTime ?? "",
      spanCount: trace.spans.length,
    };
  });

  return {
    traces,
    nextPageToken: response.nextPageToken,
  };
}

/**
 * Retrieves the full detail of a single trace including all its spans.
 * @param traceId - The unique trace identifier to fetch.
 * @returns The trace detail response containing the trace ID and all spans.
 * @throws {Error} If the trace is not found or the GCP API call fails.
 */
export async function getTrace(traceId: string): Promise<TraceDetailResponse> {
  const projectId = await getProjectId();

  const trace = await gcpFetch<Trace>(`${TRACE_API}/projects/${projectId}/traces/${traceId}`);

  return {
    traceId: trace.traceId,
    spans: trace.spans,
  };
}
