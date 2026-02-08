/**
 * React hook module for Cloud Monitoring queries and metric descriptor fetching.
 * Provides both a user-triggered mutation for time series queries and an
 * auto-fetching query for listing available metric descriptors.
 */
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { MetricsQueryRequest } from "../../../shared/types/index.js";

/**
 * Hook that provides a mutation for querying Cloud Monitoring time series data.
 * Fires on demand when the user submits a metrics query.
 * @returns A TanStack Query mutation object for triggering time series queries.
 */
export function useMetricsQuery() {
  return useMutation({
    mutationFn: (request: MetricsQueryRequest) => api.metrics.query(request),
  });
}

/**
 * Hook that auto-fetches the list of available metric descriptors on mount.
 * Data is cached with TanStack Query's default stale time.
 * @returns A TanStack Query result containing an array of MetricDescriptor objects.
 */
export function useMetricDescriptors() {
  return useQuery({
    queryKey: ["metricDescriptors"],
    queryFn: () => api.metrics.descriptors(),
  });
}
