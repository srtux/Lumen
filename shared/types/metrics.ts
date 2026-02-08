import type { TimeInterval } from "./common.js";

/** Describes a metric type's schema, including its labels, kind, and value type. */
export interface MetricDescriptor {
  /** Full resource name of the metric descriptor. */
  name: string;
  /** Metric type identifier (e.g., "compute.googleapis.com/instance/cpu/utilization"). */
  type: string;
  /** Human-readable display name for the metric. */
  displayName: string;
  /** Detailed description of what the metric measures. */
  description: string;
  /** Whether the metric is GAUGE, DELTA, or CUMULATIVE. */
  metricKind: string;
  /** Data type of the metric value (e.g., "DOUBLE", "INT64", "BOOL"). */
  valueType: string;
  /** Unit of measurement (e.g., "s", "By", "1"). */
  unit: string;
  /** Optional label descriptors that further classify the metric. */
  labels?: Array<{
    /** Label key name. */
    key: string;
    /** Data type of the label value. */
    valueType: string;
    /** Description of what the label represents. */
    description: string;
  }>;
}

/** A single data point within a time series, consisting of a time interval and a typed value. */
export interface TimeSeriesPoint {
  /** The time interval this data point covers. */
  interval: TimeInterval;
  /** The metric value, present in exactly one of the typed fields. */
  value: {
    /** Double-precision floating-point value. */
    doubleValue?: number;
    /** 64-bit integer value represented as a string to avoid precision loss. */
    int64Value?: string;
    /** Boolean value. */
    boolValue?: boolean;
  };
}

/** A collection of data points for a specific metric and monitored resource combination. */
export interface TimeSeries {
  /** Identifies the metric type and its label values. */
  metric: {
    /** Metric type identifier. */
    type: string;
    /** Label key-value pairs that distinguish this series. */
    labels: Record<string, string>;
  };
  /** The monitored resource producing this time series. */
  resource: {
    /** Resource type identifier. */
    type: string;
    /** Label key-value pairs identifying the resource instance. */
    labels: Record<string, string>;
  };
  /** Whether the metric is GAUGE, DELTA, or CUMULATIVE. */
  metricKind: string;
  /** Data type of the point values. */
  valueType: string;
  /** Data points ordered by time, most recent first. */
  points: TimeSeriesPoint[];
}

/** Request parameters for querying Cloud Monitoring time series data. */
export interface MetricsQueryRequest {
  /** Monitoring filter expression selecting the metric and resource type. */
  filter: string;
  /** ISO 8601 start time for the query interval. */
  startTime: string;
  /** ISO 8601 end time for the query interval. */
  endTime: string;
  /** Optional aggregation settings for aligning and reducing time series. */
  aggregation?: {
    /** Duration over which to align data points (e.g., "60s", "300s"). */
    alignmentPeriod: string;
    /** Per-series alignment function (e.g., "ALIGN_MEAN", "ALIGN_RATE"). */
    perSeriesAligner: string;
    /** Cross-series reduction function (e.g., "REDUCE_SUM"). */
    crossSeriesReducer?: string;
    /** Fields to group by when applying cross-series reduction. */
    groupByFields?: string[];
  };
}

/** Response from a Cloud Monitoring time series query. */
export interface MetricsQueryResponse {
  /** Array of time series matching the query filter and interval. */
  timeSeries: TimeSeries[];
  /** Token to retrieve the next page; absent when no more results exist. */
  nextPageToken?: string;
}
