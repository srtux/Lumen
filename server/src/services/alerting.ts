/**
 * Cloud Alerting service module. Wraps the GCP Monitoring REST API v3
 * to provide alert policy listing and incident retrieval.
 */
import { gcpFetch, getProjectId } from "../lib/gcp-client.js";
import type { AlertPolicy, Incident } from "../../../shared/types/index.js";

const MONITORING_API = "https://monitoring.googleapis.com/v3";

/**
 * Lists all alert policies configured in the current GCP project.
 * @returns An array of alert policy objects.
 * @throws {Error} If the GCP API call fails.
 */
export async function listAlertPolicies(): Promise<AlertPolicy[]> {
  const projectId = await getProjectId();

  const response = await gcpFetch<{
    alertPolicies?: AlertPolicy[];
    nextPageToken?: string;
  }>(`${MONITORING_API}/projects/${projectId}/alertPolicies`);

  return response.alertPolicies ?? [];
}

/**
 * Lists open incidents from Cloud Monitoring. Returns an empty array
 * if the incidents API endpoint is unavailable, since GCP does not
 * expose a public REST endpoint for incidents in all configurations.
 * @returns An array of incident objects, or an empty array on failure.
 */
export async function listIncidents(): Promise<Incident[]> {
  // The GCP Monitoring API does not expose a public REST endpoint for incidents.
  // This is a best-effort implementation that returns an empty array if unavailable.
  try {
    const projectId = await getProjectId();
    const response = await gcpFetch<{
      incidents?: Incident[];
    }>(`${MONITORING_API}/projects/${projectId}/incidents`);
    return response.incidents ?? [];
  } catch {
    return [];
  }
}
