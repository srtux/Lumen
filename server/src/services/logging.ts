/**
 * Cloud Logging service module. Wraps the GCP Logging REST API v2 to
 * provide log querying and resource type enumeration.
 */
import { gcpFetch, getProjectId } from "../lib/gcp-client.js";
import type { LogEntry, LogQueryRequest, LogQueryResponse } from "../../../shared/types/index.js";

const LOGGING_API = "https://logging.googleapis.com/v2";

/**
 * Queries Cloud Logging entries using the entries:list API.
 * @param request - Query parameters including filter, page size, ordering, and pagination token.
 * @returns A response containing matching log entries and an optional next page token.
 * @throws {Error} If the GCP API call fails.
 */
export async function queryLogs(request: LogQueryRequest): Promise<LogQueryResponse> {
  const projectId = await getProjectId();
  const body = {
    resourceNames: [`projects/${projectId}`],
    filter: request.filter,
    pageSize: request.pageSize ?? 100,
    orderBy: request.orderBy ?? "timestamp desc",
    ...(request.pageToken ? { pageToken: request.pageToken } : {}),
  };

  const response = await gcpFetch<{
    entries?: LogEntry[];
    nextPageToken?: string;
  }>(`${LOGGING_API}/entries:list`, { method: "POST", body });

  return {
    entries: response.entries ?? [],
    nextPageToken: response.nextPageToken,
  };
}

/**
 * Lists all available monitored resource types from Cloud Logging.
 * @returns An array of resource type strings (e.g., "gce_instance", "gae_app").
 * @throws {Error} If the GCP API call fails.
 */
export async function listResourceTypes(): Promise<string[]> {
  const response = await gcpFetch<{
    resourceDescriptors?: Array<{ type: string }>;
  }>(`${LOGGING_API}/monitoredResourceDescriptors`);

  return (response.resourceDescriptors ?? []).map((d) => d.type);
}
