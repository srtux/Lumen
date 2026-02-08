/** A single span within a distributed trace, representing one unit of work. */
export interface Span {
  /** Unique identifier for this span within the trace. */
  spanId: string;
  /** Display name describing the operation this span represents. */
  name: string;
  /** ISO 8601 timestamp when the span started. */
  startTime: string;
  /** ISO 8601 timestamp when the span ended. */
  endTime: string;
  /** Span ID of the parent span; absent for root spans. */
  parentSpanId?: string;
  /** Span kind indicating the relationship (e.g., "RPC_CLIENT", "RPC_SERVER"). */
  kind?: string;
  /** Key-value labels attached to this span for additional context. */
  labels?: Record<string, string>;
}

/** A complete distributed trace containing all its constituent spans. */
export interface Trace {
  /** GCP project ID that owns this trace. */
  projectId: string;
  /** Globally unique 128-bit trace identifier as a hex string. */
  traceId: string;
  /** All spans belonging to this trace. */
  spans: Span[];
}

/** Paginated response containing a list of trace summaries. */
export interface TraceListResponse {
  /** Array of trace summaries for the current page. */
  traces: TraceSummary[];
  /** Token to retrieve the next page; absent when no more results exist. */
  nextPageToken?: string;
}

/** Lightweight summary of a trace for list views, derived from its root span. */
export interface TraceSummary {
  /** Globally unique trace identifier. */
  traceId: string;
  /** Name of the root span, representing the top-level operation. */
  rootSpanName: string;
  /** Total trace duration in milliseconds. */
  durationMs: number;
  /** ISO 8601 timestamp when the trace started. */
  startTime: string;
  /** Total number of spans in the trace. */
  spanCount: number;
}

/** Detailed trace response containing all spans for a single trace. */
export interface TraceDetailResponse {
  /** The trace identifier. */
  traceId: string;
  /** All spans belonging to this trace, ordered by start time. */
  spans: Span[];
}
