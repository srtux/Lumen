/** Represents a time interval with ISO 8601 start and end timestamps. */
export interface TimeInterval {
  /** ISO 8601 timestamp marking the beginning of the interval. */
  startTime: string;
  /** ISO 8601 timestamp marking the end of the interval. */
  endTime: string;
}

/** Structured error response returned by GCP REST APIs. */
export interface GcpError {
  /** HTTP status code of the error response. */
  code: number;
  /** Human-readable description of the error. */
  message: string;
  /** GCP canonical error status string (e.g., "NOT_FOUND", "PERMISSION_DENIED"). */
  status: string;
}

/** Generic paginated response wrapper for GCP list endpoints. */
export interface PaginatedResponse<T> {
  /** Array of result items for the current page. */
  data: T[];
  /** Opaque token to fetch the next page of results; absent on the last page. */
  nextPageToken?: string;
}

/** Predefined time range presets used by the UI for quick time-window selection. */
export type TimeRangePreset = "1h" | "6h" | "24h" | "7d";
