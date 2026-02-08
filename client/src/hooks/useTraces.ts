/**
 * React hook module for Cloud Trace queries. Provides mutations for
 * listing trace summaries and fetching individual trace details.
 */
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { TraceDetailResponse } from "../../../shared/types/index.js";

/**
 * Hook that provides a mutation for listing trace summaries with optional
 * filter, start time, and end time parameters. Fires on user action.
 * @returns A TanStack Query mutation object for triggering trace list queries.
 */
export function useTraceList() {
  return useMutation({
    mutationFn: (params: { filter?: string; startTime?: string; endTime?: string }) =>
      api.traces.list(params),
  });
}

/**
 * Hook that provides a mutation for fetching the full detail of a single trace
 * including all its spans. Fires when the user selects a trace from the list.
 * @returns A TanStack Query mutation object for fetching trace details by ID.
 */
export function useTraceDetail() {
  return useMutation({
    mutationFn: (traceId: string): Promise<TraceDetailResponse> => api.traces.get(traceId),
  });
}
