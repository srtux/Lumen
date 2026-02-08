/**
 * React hook module for Cloud Monitoring alerts. Provides auto-fetching
 * queries for alert policies and incidents that load on component mount.
 */
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/**
 * Hook that auto-fetches all alert policies from the current GCP project.
 * @returns A TanStack Query result containing an array of AlertPolicy objects.
 */
export function useAlertPolicies() {
  return useQuery({
    queryKey: ["alertPolicies"],
    queryFn: () => api.alerts.policies(),
  });
}

/**
 * Hook that auto-fetches all active and resolved incidents from Cloud Monitoring.
 * @returns A TanStack Query result containing an array of Incident objects.
 */
export function useIncidents() {
  return useQuery({
    queryKey: ["incidents"],
    queryFn: () => api.alerts.incidents(),
  });
}
