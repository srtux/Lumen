/**
 * React hook module for Cloud Logging queries. Wraps the logs API
 * endpoint with TanStack Query's useMutation for user-triggered searches.
 */
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { LogQueryRequest } from "../../../shared/types/index.js";

/**
 * Hook that provides a mutation for querying Cloud Logging entries.
 * Fires on demand when the user submits a log search, not automatically.
 * @returns A TanStack Query mutation object with mutate/mutateAsync for triggering log queries.
 */
export function useLogs() {
  return useMutation({
    mutationFn: (request: LogQueryRequest) => api.logs.query(request),
  });
}
