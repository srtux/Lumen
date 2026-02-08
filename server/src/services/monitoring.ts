/**
 * Cloud Monitoring service module. Wraps the GCP Monitoring REST API v3
 * to provide time series querying and metric descriptor listing.
 */
import { gcpFetch, getProjectId } from "../lib/gcp-client.js";
import type {
  TimeSeries,
  MetricDescriptor,
  MetricsQueryRequest,
  MetricsQueryResponse,
} from "../../../shared/types/index.js";

const MONITORING_API = "https://monitoring.googleapis.com/v3";

/**
 * Queries Cloud Monitoring time series data for a given filter and time range.
 * Supports optional aggregation with alignment and cross-series reduction.
 * @param request - Query parameters including filter, time range, and optional aggregation.
 * @returns A response containing matching time series data.
 * @throws {Error} If the GCP API call fails.
 */
export async function queryTimeSeries(request: MetricsQueryRequest): Promise<MetricsQueryResponse> {
  const projectId = await getProjectId();
  const params: Record<string, string> = {
    filter: request.filter,
    "interval.startTime": request.startTime,
    "interval.endTime": request.endTime,
  };

  if (request.aggregation) {
    params["aggregation.alignmentPeriod"] = request.aggregation.alignmentPeriod;
    params["aggregation.perSeriesAligner"] = request.aggregation.perSeriesAligner;
    if (request.aggregation.crossSeriesReducer) {
      params["aggregation.crossSeriesReducer"] = request.aggregation.crossSeriesReducer;
    }
    if (request.aggregation.groupByFields) {
      request.aggregation.groupByFields.forEach((field) => {
        params["aggregation.groupByFields"] = field;
      });
    }
  }

  const response = await gcpFetch<{
    timeSeries?: TimeSeries[];
    nextPageToken?: string;
  }>(`${MONITORING_API}/projects/${projectId}/timeSeries`, { params });

  return {
    timeSeries: response.timeSeries ?? [],
    nextPageToken: response.nextPageToken,
  };
}

/**
 * Lists available metric descriptors from Cloud Monitoring, optionally filtered.
 * @param filter - Optional monitoring filter to narrow the descriptor list.
 * @returns An array of metric descriptor objects.
 * @throws {Error} If the GCP API call fails.
 */
export async function listMetricDescriptors(filter?: string): Promise<MetricDescriptor[]> {
  const projectId = await getProjectId();
  const params: Record<string, string> = {};
  if (filter) {
    params.filter = filter;
  }

  const response = await gcpFetch<{
    metricDescriptors?: MetricDescriptor[];
    nextPageToken?: string;
  }>(`${MONITORING_API}/projects/${projectId}/metricDescriptors`, { params });

  return response.metricDescriptors ?? [];
}
