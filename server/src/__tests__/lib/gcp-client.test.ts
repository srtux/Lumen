// We need to test the actual gcp-client module, which depends on:
// 1. google-auth-library (GoogleAuth)
// 2. global fetch
//
// The challenge: gcp-client.ts creates `const auth = new GoogleAuth(...)` at module
// top-level. We mock GoogleAuth via vi.mock, but need access to the mock instance
// methods from tests. We solve this by storing references in a shared object.

import { vi, describe, it, expect, beforeEach } from "vitest";

// Shared container for mock functions (avoids TDZ issues with vi.mock hoisting)
const mocks = {
  getClient: vi.fn(),
  getProjectId: vi.fn(),
  getAccessToken: vi.fn(),
  fetch: vi.fn(),
};

// Mock global fetch before gcp-client module loads
vi.stubGlobal("fetch", mocks.fetch);

// We cannot easily mock GoogleAuth at the google-auth-library level due to
// hoisting TDZ issues. Instead, we test the gcp-client functions by mocking
// at the integration level: mocking getAccessToken for gcpFetch tests, etc.
//
// However, to properly test getAccessToken and getProjectId, we need to mock
// GoogleAuth. We'll take a different approach: mock the gcp-client module
// for service tests, and for this test file we'll test the functions that
// depend on fetch directly by controlling the auth mock.

// For proper unit testing of gcp-client.ts, we need to mock the GoogleAuth class.
// We use a dynamic import approach to avoid TDZ issues.

let getAccessToken: typeof import("../../lib/gcp-client.js").getAccessToken;
let getProjectId: typeof import("../../lib/gcp-client.js").getProjectId;
let gcpFetch: typeof import("../../lib/gcp-client.js").gcpFetch;
let gcpFetchPaginated: typeof import("../../lib/gcp-client.js").gcpFetchPaginated;

beforeAll(async () => {
  // Mock google-auth-library before importing gcp-client
  vi.doMock("google-auth-library", () => ({
    GoogleAuth: class MockGoogleAuth {
      getClient = mocks.getClient;
      getProjectId = mocks.getProjectId;
    },
  }));

  const mod = await import("../../lib/gcp-client.js");
  getAccessToken = mod.getAccessToken;
  getProjectId = mod.getProjectId;
  gcpFetch = mod.gcpFetch;
  gcpFetchPaginated = mod.gcpFetchPaginated;
});

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.GCP_PROJECT_ID;
});

describe("getAccessToken", () => {
  it("returns token from GoogleAuth client", async () => {
    mocks.getClient.mockResolvedValue({
      getAccessToken: mocks.getAccessToken,
    });
    mocks.getAccessToken.mockResolvedValue({ token: "test-token-123" });

    const token = await getAccessToken();
    expect(token).toBe("test-token-123");
    expect(mocks.getClient).toHaveBeenCalledOnce();
    expect(mocks.getAccessToken).toHaveBeenCalledOnce();
  });

  it("throws if no token is returned", async () => {
    mocks.getClient.mockResolvedValue({
      getAccessToken: mocks.getAccessToken,
    });
    mocks.getAccessToken.mockResolvedValue({ token: null });

    await expect(getAccessToken()).rejects.toThrow("Failed to obtain GCP access token");
  });

  it("throws if token is undefined", async () => {
    mocks.getClient.mockResolvedValue({
      getAccessToken: mocks.getAccessToken,
    });
    mocks.getAccessToken.mockResolvedValue({});

    await expect(getAccessToken()).rejects.toThrow("Failed to obtain GCP access token");
  });
});

describe("getProjectId", () => {
  it("returns project ID from environment variable", async () => {
    process.env.GCP_PROJECT_ID = "my-env-project";

    const projectId = await getProjectId();
    expect(projectId).toBe("my-env-project");
    expect(mocks.getProjectId).not.toHaveBeenCalled();
  });

  it("ignores placeholder env var value", async () => {
    process.env.GCP_PROJECT_ID = "your-gcp-project-id";
    mocks.getProjectId.mockResolvedValue("auth-project-id");

    const projectId = await getProjectId();
    expect(projectId).toBe("auth-project-id");
    expect(mocks.getProjectId).toHaveBeenCalledOnce();
  });

  it("falls back to auth.getProjectId() when env var is not set", async () => {
    mocks.getProjectId.mockResolvedValue("auth-project-id");

    const projectId = await getProjectId();
    expect(projectId).toBe("auth-project-id");
    expect(mocks.getProjectId).toHaveBeenCalledOnce();
  });

  it("throws if neither env var nor auth provides a project ID", async () => {
    mocks.getProjectId.mockResolvedValue(null);

    await expect(getProjectId()).rejects.toThrow("Could not determine GCP project ID");
  });

  it("falls back to auth when env var is empty string", async () => {
    process.env.GCP_PROJECT_ID = "";
    mocks.getProjectId.mockResolvedValue("fallback-project");

    const projectId = await getProjectId();
    expect(projectId).toBe("fallback-project");
  });
});

describe("gcpFetch", () => {
  beforeEach(() => {
    mocks.getClient.mockResolvedValue({
      getAccessToken: mocks.getAccessToken,
    });
    mocks.getAccessToken.mockResolvedValue({ token: "test-token" });
  });

  it("makes a GET request with correct URL and headers", async () => {
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ data: "result" }),
    });

    const result = await gcpFetch<{ data: string }>("https://api.example.com/resource");

    expect(mocks.fetch).toHaveBeenCalledWith("https://api.example.com/resource", {
      method: "GET",
      headers: {
        Authorization: "Bearer test-token",
        "Content-Type": "application/json",
      },
    });
    expect(result).toEqual({ data: "result" });
  });

  it("appends query params to URL", async () => {
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({}),
    });

    await gcpFetch("https://api.example.com/resource", {
      params: { filter: "severity=ERROR", pageSize: "10" },
    });

    const calledUrl = mocks.fetch.mock.calls[0][0] as string;
    expect(calledUrl).toContain("https://api.example.com/resource?");
    expect(calledUrl).toContain("filter=severity%3DERROR");
    expect(calledUrl).toContain("pageSize=10");
  });

  it("sends POST request with JSON body", async () => {
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: 1 }),
    });

    const result = await gcpFetch("https://api.example.com/resource", {
      method: "POST",
      body: { filter: "test-filter", pageSize: 50 },
    });

    expect(mocks.fetch).toHaveBeenCalledWith("https://api.example.com/resource", {
      method: "POST",
      headers: {
        Authorization: "Bearer test-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ filter: "test-filter", pageSize: 50 }),
    });
    expect(result).toEqual({ id: 1 });
  });

  it("throws on non-2xx response with error body", async () => {
    mocks.fetch.mockResolvedValue({
      ok: false,
      status: 403,
      statusText: "Forbidden",
      json: () =>
        Promise.resolve({
          error: { code: 403, message: "Permission denied" },
        }),
    });

    await expect(gcpFetch("https://api.example.com/resource")).rejects.toThrow(
      "GCP API error 403: Permission denied"
    );
  });

  it("throws on non-2xx response when JSON parsing fails", async () => {
    mocks.fetch.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      json: () => Promise.reject(new Error("Not JSON")),
    });

    await expect(gcpFetch("https://api.example.com/resource")).rejects.toThrow(
      "GCP API error 500: Internal Server Error"
    );
  });

  it("throws with response.status when error body has no code", async () => {
    mocks.fetch.mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
      json: () => Promise.resolve({}),
    });

    await expect(gcpFetch("https://api.example.com/resource")).rejects.toThrow(
      "GCP API error 404: Not Found"
    );
  });

  it("does not include body key in options when no body is provided", async () => {
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({}),
    });

    await gcpFetch("https://api.example.com/resource");

    const fetchOptions = mocks.fetch.mock.calls[0][1];
    expect(fetchOptions).not.toHaveProperty("body");
  });
});

describe("gcpFetchPaginated", () => {
  beforeEach(() => {
    mocks.getClient.mockResolvedValue({
      getAccessToken: mocks.getAccessToken,
    });
    mocks.getAccessToken.mockResolvedValue({ token: "test-token" });
  });

  it("follows pagination for GET requests via params", async () => {
    // First page
    mocks.fetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          items: [{ id: 1 }, { id: 2 }],
          nextPageToken: "page2-token",
        }),
    });
    // Second page
    mocks.fetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          items: [{ id: 3 }],
        }),
    });

    const results = await gcpFetchPaginated<{ id: number }>(
      "https://api.example.com/items",
      "items",
      { params: { filter: "active" } }
    );

    expect(results).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
    expect(mocks.fetch).toHaveBeenCalledTimes(2);

    // Verify first call does not have pageToken
    const firstUrl = mocks.fetch.mock.calls[0][0] as string;
    expect(firstUrl).toContain("filter=active");
    expect(firstUrl).not.toContain("pageToken");

    // Verify second call has pageToken in params
    const secondUrl = mocks.fetch.mock.calls[1][0] as string;
    expect(secondUrl).toContain("pageToken=page2-token");
    expect(secondUrl).toContain("filter=active");
  });

  it("follows pagination for POST requests via body", async () => {
    // First page
    mocks.fetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          entries: [{ id: "a" }],
          nextPageToken: "next-page",
        }),
    });
    // Second page
    mocks.fetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          entries: [{ id: "b" }],
        }),
    });

    const results = await gcpFetchPaginated<{ id: string }>(
      "https://api.example.com/entries",
      "entries",
      { method: "POST", body: { filter: "test" } }
    );

    expect(results).toEqual([{ id: "a" }, { id: "b" }]);
    expect(mocks.fetch).toHaveBeenCalledTimes(2);

    // Verify first call body does not have pageToken
    const firstBody = JSON.parse(mocks.fetch.mock.calls[0][1].body);
    expect(firstBody).toEqual({ filter: "test" });

    // Verify second call body has pageToken
    const secondBody = JSON.parse(mocks.fetch.mock.calls[1][1].body);
    expect(secondBody).toEqual({ filter: "test", pageToken: "next-page" });
  });

  it("returns empty array when resultsKey is not in response", async () => {
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({}),
    });

    const results = await gcpFetchPaginated("https://api.example.com/items", "items");

    expect(results).toEqual([]);
  });

  it("handles single page without nextPageToken", async () => {
    mocks.fetch.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          items: [{ id: 1 }],
        }),
    });

    const results = await gcpFetchPaginated<{ id: number }>(
      "https://api.example.com/items",
      "items"
    );

    expect(results).toEqual([{ id: 1 }]);
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
  });

  it("accumulates results across multiple pages", async () => {
    mocks.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: [1, 2], nextPageToken: "t1" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: [3, 4], nextPageToken: "t2" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ data: [5] }),
      });

    const results = await gcpFetchPaginated<number>("https://api.example.com/data", "data");

    expect(results).toEqual([1, 2, 3, 4, 5]);
    expect(mocks.fetch).toHaveBeenCalledTimes(3);
  });
});
