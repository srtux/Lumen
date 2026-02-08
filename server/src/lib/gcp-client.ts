/**
 * Core GCP HTTP client module. Provides authenticated fetch utilities for
 * calling Google Cloud Platform REST APIs using Application Default Credentials.
 * All server-side GCP communication flows through {@link gcpFetch} and
 * {@link gcpFetchPaginated}.
 */
import { GoogleAuth } from "google-auth-library";

const auth = new GoogleAuth({
  scopes: ["https://www.googleapis.com/auth/cloud-platform"],
});

/**
 * Retrieves a fresh OAuth2 access token from Application Default Credentials.
 * @returns The bearer token string for GCP API authorization.
 * @throws {Error} If no valid token can be obtained from ADC.
 */
export async function getAccessToken(): Promise<string> {
  const client = await auth.getClient();
  const tokenResponse = await client.getAccessToken();
  if (!tokenResponse.token) {
    throw new Error("Failed to obtain GCP access token");
  }
  return tokenResponse.token;
}

/**
 * Resolves the active GCP project ID, checking the GCP_PROJECT_ID environment
 * variable first and falling back to ADC metadata.
 * @returns The GCP project ID string.
 * @throws {Error} If no project ID can be determined from env or ADC.
 */
export async function getProjectId(): Promise<string> {
  const envProjectId = process.env.GCP_PROJECT_ID;
  if (envProjectId && envProjectId !== "your-gcp-project-id") {
    return envProjectId;
  }
  const projectId = await auth.getProjectId();
  if (!projectId) {
    throw new Error(
      "Could not determine GCP project ID. Set GCP_PROJECT_ID in .env or configure ADC."
    );
  }
  return projectId;
}

/** Options for configuring a GCP API request via {@link gcpFetch}. */
interface GcpFetchOptions {
  /** HTTP method to use. Defaults to "GET". */
  method?: "GET" | "POST";
  /** JSON request body for POST requests. */
  body?: Record<string, unknown>;
  /** URL query parameters to append to the request URL. */
  params?: Record<string, string>;
}

/**
 * Makes an authenticated HTTP request to a GCP REST API endpoint.
 * Automatically attaches an ADC bearer token and handles error responses.
 * @param url - The full GCP API URL to call.
 * @param options - Request configuration (method, body, query params).
 * @returns The parsed JSON response body typed as T.
 * @throws {Error} If the API returns a non-OK status code, with details from the error body.
 */
export async function gcpFetch<T>(url: string, options: GcpFetchOptions = {}): Promise<T> {
  const token = await getAccessToken();
  const { method = "GET", body, params } = options;

  let fullUrl = url;
  if (params) {
    const searchParams = new URLSearchParams(params);
    fullUrl = `${url}?${searchParams.toString()}`;
  }

  const response = await fetch(fullUrl, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => ({
      error: { code: response.status, message: response.statusText },
    }))) as { error?: { code: number; message: string } };
    const err = errorBody.error;
    throw new Error(
      `GCP API error ${err?.code ?? response.status}: ${err?.message ?? response.statusText}`
    );
  }

  return (await response.json()) as T;
}

/**
 * Fetches all pages of a paginated GCP API endpoint and returns the
 * concatenated results. Follows nextPageToken until exhausted.
 * @param url - The full GCP API URL to call.
 * @param resultsKey - The JSON key containing the array of results in each page response.
 * @param options - Request configuration (method, body, query params).
 * @returns All results across all pages concatenated into a single array.
 * @throws {Error} If any individual page request fails.
 */
export async function gcpFetchPaginated<T>(
  url: string,
  resultsKey: string,
  options: GcpFetchOptions = {}
): Promise<T[]> {
  const results: T[] = [];
  let pageToken: string | undefined;

  do {
    let response: Record<string, unknown>;

    if (options.method === "POST") {
      const body = { ...(options.body ?? {}), ...(pageToken ? { pageToken } : {}) };
      response = await gcpFetch<Record<string, unknown>>(url, {
        ...options,
        body,
      });
    } else {
      const params = { ...(options.params ?? {}), ...(pageToken ? { pageToken } : {}) };
      response = await gcpFetch<Record<string, unknown>>(url, {
        ...options,
        params,
      });
    }

    const items = response[resultsKey];
    if (Array.isArray(items)) {
      results.push(...(items as T[]));
    }

    pageToken = response.nextPageToken as string | undefined;
  } while (pageToken);

  return results;
}
