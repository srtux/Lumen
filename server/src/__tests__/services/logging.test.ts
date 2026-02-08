import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("../../lib/gcp-client.js", () => ({
  gcpFetch: vi.fn(),
  getProjectId: vi.fn(),
  getAccessToken: vi.fn(),
  gcpFetchPaginated: vi.fn(),
}));

import { gcpFetch, getProjectId } from "../../lib/gcp-client.js";
import { queryLogs, listResourceTypes } from "../../services/logging.js";

const mockGcpFetch = vi.mocked(gcpFetch);
const mockGetProjectId = vi.mocked(getProjectId);

beforeEach(() => {
  mockGetProjectId.mockResolvedValue("test-project");
});

describe("queryLogs", () => {
  it("sends correct POST body with resourceNames, filter, pageSize, orderBy", async () => {
    mockGcpFetch.mockResolvedValue({
      entries: [
        {
          insertId: "abc",
          timestamp: "2024-01-01T00:00:00Z",
          severity: "ERROR",
          logName: "projects/test-project/logs/error-log",
          resource: { type: "gce_instance", labels: {} },
        },
      ],
      nextPageToken: "next-token",
    });

    const result = await queryLogs({ filter: 'severity="ERROR"' });

    expect(mockGetProjectId).toHaveBeenCalledOnce();
    expect(mockGcpFetch).toHaveBeenCalledWith("https://logging.googleapis.com/v2/entries:list", {
      method: "POST",
      body: {
        resourceNames: ["projects/test-project"],
        filter: 'severity="ERROR"',
        pageSize: 100,
        orderBy: "timestamp desc",
      },
    });
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0].insertId).toBe("abc");
    expect(result.nextPageToken).toBe("next-token");
  });

  it("uses provided pageSize and orderBy", async () => {
    mockGcpFetch.mockResolvedValue({ entries: [] });

    await queryLogs({
      filter: "test",
      pageSize: 50,
      orderBy: "timestamp asc",
    });

    expect(mockGcpFetch).toHaveBeenCalledWith("https://logging.googleapis.com/v2/entries:list", {
      method: "POST",
      body: {
        resourceNames: ["projects/test-project"],
        filter: "test",
        pageSize: 50,
        orderBy: "timestamp asc",
      },
    });
  });

  it("includes pageToken when provided", async () => {
    mockGcpFetch.mockResolvedValue({ entries: [] });

    await queryLogs({
      filter: "test",
      pageToken: "my-page-token",
    });

    expect(mockGcpFetch).toHaveBeenCalledWith("https://logging.googleapis.com/v2/entries:list", {
      method: "POST",
      body: {
        resourceNames: ["projects/test-project"],
        filter: "test",
        pageSize: 100,
        orderBy: "timestamp desc",
        pageToken: "my-page-token",
      },
    });
  });

  it("handles empty response (no entries key)", async () => {
    mockGcpFetch.mockResolvedValue({});

    const result = await queryLogs({ filter: "test" });

    expect(result.entries).toEqual([]);
    expect(result.nextPageToken).toBeUndefined();
  });

  it("returns LogQueryResponse shape", async () => {
    mockGcpFetch.mockResolvedValue({
      entries: [
        {
          insertId: "1",
          timestamp: "2024-01-01T00:00:00Z",
          severity: "INFO",
          logName: "test-log",
          resource: { type: "global", labels: {} },
          textPayload: "Hello",
        },
      ],
    });

    const result = await queryLogs({ filter: "test" });

    expect(result).toHaveProperty("entries");
    expect(result).toHaveProperty("nextPageToken");
    expect(result.entries[0]).toHaveProperty("textPayload", "Hello");
  });
});

describe("listResourceTypes", () => {
  it("calls correct URL and extracts types from response", async () => {
    mockGcpFetch.mockResolvedValue({
      resourceDescriptors: [
        { type: "gce_instance" },
        { type: "gke_container" },
        { type: "cloud_function" },
      ],
    });

    const types = await listResourceTypes();

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://logging.googleapis.com/v2/monitoredResourceDescriptors"
    );
    expect(types).toEqual(["gce_instance", "gke_container", "cloud_function"]);
  });

  it("handles empty response", async () => {
    mockGcpFetch.mockResolvedValue({});

    const types = await listResourceTypes();

    expect(types).toEqual([]);
  });

  it("handles response with empty resourceDescriptors array", async () => {
    mockGcpFetch.mockResolvedValue({ resourceDescriptors: [] });

    const types = await listResourceTypes();

    expect(types).toEqual([]);
  });
});
