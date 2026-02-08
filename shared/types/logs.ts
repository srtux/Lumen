/** A single log entry returned by the Cloud Logging API. */
export interface LogEntry {
  /** Unique identifier assigned by Cloud Logging for deduplication. */
  insertId: string;
  /** ISO 8601 timestamp when the log entry was created. */
  timestamp: string;
  /** Log severity level (e.g., "INFO", "WARNING", "ERROR"). */
  severity: string;
  /** Full resource name of the log (e.g., "projects/my-project/logs/my-log"). */
  logName: string;
  /** The monitored resource that produced this log entry. */
  resource: {
    /** Resource type identifier (e.g., "gce_instance", "gae_app"). */
    type: string;
    /** Key-value labels identifying the specific resource instance. */
    labels: Record<string, string>;
  };
  /** Plain-text log message, present when the entry has no structured payload. */
  textPayload?: string;
  /** Structured JSON payload for entries with rich data. */
  jsonPayload?: Record<string, unknown>;
  /** User-defined labels attached to this log entry. */
  labels?: Record<string, string>;
}

/** Request parameters for querying Cloud Logging entries. */
export interface LogQueryRequest {
  /** Cloud Logging filter expression (e.g., 'severity="ERROR"'). */
  filter: string;
  /** Maximum number of entries to return per page. Defaults to 100. */
  pageSize?: number;
  /** Sort order for results (e.g., "timestamp desc"). */
  orderBy?: string;
  /** Pagination token from a previous response to fetch the next page. */
  pageToken?: string;
}

/** Response from a Cloud Logging query containing matched entries. */
export interface LogQueryResponse {
  /** Array of log entries matching the query filter. */
  entries: LogEntry[];
  /** Token to retrieve the next page; absent when no more results exist. */
  nextPageToken?: string;
}
