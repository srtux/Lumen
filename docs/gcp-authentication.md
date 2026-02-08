# GCP Authentication Guide

All communication with Google Cloud Platform APIs is authenticated using Application Default Credentials (ADC). This document explains how authentication works in Lumen, how to set it up, and how to troubleshoot common issues.

## How Application Default Credentials Work

ADC is a strategy provided by Google's `google-auth-library` that automatically finds credentials in a predictable order:

1. **Environment variable**: If `GOOGLE_APPLICATION_CREDENTIALS` is set, ADC loads the service account key file at that path.
2. **User credentials**: If the developer has run `gcloud auth application-default login`, ADC uses the resulting credential file (typically at `~/.config/gcloud/application_default_credentials.json`).
3. **Metadata server**: If running on GCP infrastructure (GCE, Cloud Run, GKE, etc.), ADC uses the instance metadata server to obtain credentials automatically.

Lumen uses option 2 for local development and option 3 for deployed environments.

## The GoogleAuth Singleton

In `server/src/lib/gcp-client.ts`, a single `GoogleAuth` instance is created at module load time:

```typescript
import { GoogleAuth } from "google-auth-library";

const auth = new GoogleAuth({
  scopes: ["https://www.googleapis.com/auth/cloud-platform"],
});
```

Key points about this singleton:

- **Created once**: The `GoogleAuth` instance is created when the module first loads. All subsequent imports of `gcp-client.ts` share the same instance.
- **Scope**: The `cloud-platform` scope grants access to all GCP APIs. This is the broadest scope and simplifies configuration since Lumen reads from multiple GCP services.
- **Credential caching**: `GoogleAuth` internally caches the authenticated client, so calling `auth.getClient()` repeatedly does not re-authenticate each time.

## Token Lifecycle

```typescript
export async function getAccessToken(): Promise<string> {
  const client = await auth.getClient();
  const tokenResponse = await client.getAccessToken();
  if (!tokenResponse.token) {
    throw new Error("Failed to obtain GCP access token");
  }
  return tokenResponse.token;
}
```

The `google-auth-library` handles token refresh automatically:

- OAuth2 access tokens typically expire after **1 hour**.
- When `client.getAccessToken()` is called, the library checks if the current token is still valid. If it has expired (or is close to expiring), it automatically refreshes the token before returning it.
- Developers do not need to handle token expiry or refresh logic manually.

Every call to `gcpFetch` obtains a fresh token via `getAccessToken()`. In practice, the library returns the cached token when it is still valid and only makes a refresh request when needed.

## Project ID Resolution

```typescript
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
```

The resolution order is:

1. **`GCP_PROJECT_ID` environment variable**: Checked first. The placeholder value `"your-gcp-project-id"` is explicitly ignored (this is the default in the `.env` template).
2. **ADC metadata**: If the env var is not set or is the placeholder, `auth.getProjectId()` is called. This reads the project from the credentials file or the GCE metadata server.
3. **Error**: If neither source provides a project ID, an error is thrown with a descriptive message.

## How gcpFetch Attaches Bearer Tokens

Every GCP API call flows through `gcpFetch`:

```typescript
export async function gcpFetch<T>(url: string, options: GcpFetchOptions = {}): Promise<T> {
  const token = await getAccessToken();
  const { method = "GET", body, params } = options;

  // ... URL construction ...

  const response = await fetch(fullUrl, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  // ... error handling ...
}
```

The `Authorization: Bearer <token>` header is added to every request automatically. Service modules (logging, monitoring, tracing, alerting) never deal with authentication directly -- they just call `gcpFetch` with a URL and options.

## Setup Instructions

### 1. Install the Google Cloud CLI

If you have not already, install the `gcloud` CLI:

```bash
# macOS
brew install google-cloud-sdk

# Or download from https://cloud.google.com/sdk/docs/install
```

### 2. Authenticate for Application Default Credentials

```bash
gcloud auth application-default login
```

This opens a browser window for Google OAuth. After authenticating, a credential file is saved locally that the `google-auth-library` will use.

### 3. Set the Project ID

Create a `.env` file in the project root (`Lumen/.env`):

```env
GCP_PROJECT_ID=your-actual-project-id
```

Alternatively, you can set the default project in gcloud:

```bash
gcloud config set project your-actual-project-id
```

If the project is set in gcloud and you have ADC configured, Lumen will pick up the project ID automatically without needing the `.env` file.

### 4. Enable Required GCP APIs

The following APIs must be enabled in your GCP project:

```bash
gcloud services enable logging.googleapis.com
gcloud services enable monitoring.googleapis.com
gcloud services enable cloudtrace.googleapis.com
gcloud services enable cloudresourcemanager.googleapis.com
```

Or enable them all at once:

```bash
gcloud services enable \
  logging.googleapis.com \
  monitoring.googleapis.com \
  cloudtrace.googleapis.com \
  cloudresourcemanager.googleapis.com
```

### 5. Verify the Setup

Start the server and hit the health endpoint:

```bash
cd server && npm run dev

# In another terminal:
curl http://localhost:3001/api/health
```

A successful response looks like:

```json
{
  "status": "ok",
  "project": "your-project-id",
  "name": "Your Project Name"
}
```

## Required IAM Roles / Permissions

The authenticated user or service account needs these roles at minimum:

| Role                              | Purpose                           |
| --------------------------------- | --------------------------------- |
| `roles/logging.viewer`            | Read Cloud Logging entries        |
| `roles/monitoring.viewer`         | Read metrics, descriptors, alerts |
| `roles/cloudtrace.user`           | Read trace data                   |
| `roles/resourcemanager.projectIamAdmin` or `roles/viewer` | Health check (read project info) |

For a simpler setup during development, the broad `roles/viewer` role on the project grants read access to all of the above.

If using a service account, assign these roles:

```bash
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:YOUR_SA@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/logging.viewer"

gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:YOUR_SA@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/monitoring.viewer"

gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member="serviceAccount:YOUR_SA@YOUR_PROJECT_ID.iam.gserviceaccount.com" \
  --role="roles/cloudtrace.user"
```

## The .env File

The `.env` file lives at the project root (`Lumen/.env`), not inside `server/` or `client/`. The server loads it using a relative path:

```typescript
// server/src/index.ts
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, "../../.env") });
```

This resolves to `Lumen/.env` since `__dirname` is `Lumen/server/src`.

The `.env` file is git-ignored. The only variable currently used is:

```env
GCP_PROJECT_ID=your-gcp-project-id
```

## Troubleshooting Common Auth Errors

### "Failed to obtain GCP access token"

**Cause**: No valid ADC credentials found.

**Fix**: Run `gcloud auth application-default login` and ensure the browser OAuth flow completes successfully.

### "Could not determine GCP project ID. Set GCP_PROJECT_ID in .env or configure ADC."

**Cause**: Neither the `GCP_PROJECT_ID` environment variable nor ADC metadata provides a project ID.

**Fix**: Either set `GCP_PROJECT_ID` in your `.env` file or run `gcloud config set project YOUR_PROJECT`.

### "GCP API error 403: Permission denied"

**Cause**: The authenticated identity lacks the required IAM permissions.

**Fix**: Ensure the user or service account has the roles listed above. Check with:

```bash
gcloud projects get-iam-policy YOUR_PROJECT_ID \
  --flatten="bindings[].members" \
  --format="table(bindings.role)" \
  --filter="bindings.members:YOUR_EMAIL"
```

### "GCP API error 403: Cloud Logging API has not been used in project..."

**Cause**: The required API is not enabled in the GCP project.

**Fix**: Enable the API:

```bash
gcloud services enable logging.googleapis.com
```

### "GCP API error 401: Request had invalid authentication credentials"

**Cause**: The token has expired and cannot be refreshed, or the credential file is corrupted.

**Fix**: Re-authenticate:

```bash
gcloud auth application-default revoke
gcloud auth application-default login
```

### Health endpoint returns 503

**Cause**: Any authentication or connectivity issue. The health endpoint calls the Resource Manager API as a canary check.

**Fix**: Check the `message` field in the response body for details. Common causes:
- No internet connectivity
- ADC not configured
- Project ID not set
- Resource Manager API not enabled

## Related Documentation

- [Architecture](./architecture.md) -- System overview and data flow
- [Server Guide](./server-guide.md) -- How gcpFetch is used in services
- [API Reference](./api-reference.md) -- All endpoints and their GCP API mappings
