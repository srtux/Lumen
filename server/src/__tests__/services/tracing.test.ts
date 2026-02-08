import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("../../lib/gcp-client.js", () => ({
  gcpFetch: vi.fn(),
  getProjectId: vi.fn(),
  getAccessToken: vi.fn(),
  gcpFetchPaginated: vi.fn(),
}));

import { gcpFetch, getProjectId } from "../../lib/gcp-client.js";
import { listTraces, getTrace } from "../../services/tracing.js";

const mockGcpFetch = vi.mocked(gcpFetch);
const mockGetProjectId = vi.mocked(getProjectId);

beforeEach(() => {
  mockGetProjectId.mockResolvedValue("test-project");
});

describe("listTraces", () => {
  it("sends correct params (view, pageSize)", async () => {
    mockGcpFetch.mockResolvedValue({ traces: [] });

    await listTraces();

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://cloudtrace.googleapis.com/v1/projects/test-project/traces",
      {
        params: {
          view: "ROOTSPAN",
          pageSize: "50",
        },
      }
    );
  });

  it("includes filter, startTime, endTime when provided", async () => {
    mockGcpFetch.mockResolvedValue({ traces: [] });

    await listTraces("span:myspan", "2024-01-01T00:00:00Z", "2024-01-01T01:00:00Z");

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://cloudtrace.googleapis.com/v1/projects/test-project/traces",
      {
        params: {
          view: "ROOTSPAN",
          pageSize: "50",
          filter: "span:myspan",
          startTime: "2024-01-01T00:00:00Z",
          endTime: "2024-01-01T01:00:00Z",
        },
      }
    );
  });

  it("correctly transforms Trace[] to TraceSummary[]", async () => {
    mockGcpFetch.mockResolvedValue({
      traces: [
        {
          projectId: "test-project",
          traceId: "trace-1",
          spans: [
            {
              spanId: "span-child",
              name: "child-op",
              startTime: "2024-01-01T00:00:01Z",
              endTime: "2024-01-01T00:00:02Z",
              parentSpanId: "span-root",
            },
            {
              spanId: "span-root",
              name: "root-op",
              startTime: "2024-01-01T00:00:00Z",
              endTime: "2024-01-01T00:00:03Z",
            },
          ],
        },
      ],
    });

    const result = await listTraces();

    expect(result.traces).toHaveLength(1);
    const summary = result.traces[0];
    expect(summary.traceId).toBe("trace-1");
    expect(summary.rootSpanName).toBe("root-op");
    expect(summary.durationMs).toBe(3000); // 3 seconds
    expect(summary.startTime).toBe("2024-01-01T00:00:00Z");
    expect(summary.spanCount).toBe(2);
  });

  it("handles root span detection (span without parentSpanId)", async () => {
    mockGcpFetch.mockResolvedValue({
      traces: [
        {
          projectId: "test-project",
          traceId: "trace-2",
          spans: [
            {
              spanId: "span-1",
              name: "the-root",
              startTime: "2024-01-01T00:00:00Z",
              endTime: "2024-01-01T00:00:01Z",
            },
          ],
        },
      ],
    });

    const result = await listTraces();

    expect(result.traces[0].rootSpanName).toBe("the-root");
  });

  it("falls back to first span when no span lacks parentSpanId", async () => {
    mockGcpFetch.mockResolvedValue({
      traces: [
        {
          projectId: "test-project",
          traceId: "trace-3",
          spans: [
            {
              spanId: "span-a",
              name: "first-span",
              startTime: "2024-01-01T00:00:00Z",
              endTime: "2024-01-01T00:00:01Z",
              parentSpanId: "external-parent",
            },
            {
              spanId: "span-b",
              name: "second-span",
              startTime: "2024-01-01T00:00:00Z",
              endTime: "2024-01-01T00:00:02Z",
              parentSpanId: "span-a",
            },
          ],
        },
      ],
    });

    const result = await listTraces();

    expect(result.traces[0].rootSpanName).toBe("first-span");
  });

  it("handles empty spans array", async () => {
    mockGcpFetch.mockResolvedValue({
      traces: [
        {
          projectId: "test-project",
          traceId: "trace-4",
          spans: [],
        },
      ],
    });

    const result = await listTraces();

    expect(result.traces[0].rootSpanName).toBe("unknown");
    expect(result.traces[0].durationMs).toBe(0);
    expect(result.traces[0].startTime).toBe("");
    expect(result.traces[0].spanCount).toBe(0);
  });

  it("handles empty response (no traces key)", async () => {
    mockGcpFetch.mockResolvedValue({});

    const result = await listTraces();

    expect(result.traces).toEqual([]);
    expect(result.nextPageToken).toBeUndefined();
  });

  it("passes through nextPageToken", async () => {
    mockGcpFetch.mockResolvedValue({
      traces: [],
      nextPageToken: "next-page-token",
    });

    const result = await listTraces();

    expect(result.nextPageToken).toBe("next-page-token");
  });
});

describe("getTrace", () => {
  it("calls correct URL and returns TraceDetailResponse", async () => {
    mockGcpFetch.mockResolvedValue({
      projectId: "test-project",
      traceId: "abc123",
      spans: [
        {
          spanId: "span-1",
          name: "root",
          startTime: "2024-01-01T00:00:00Z",
          endTime: "2024-01-01T00:00:01Z",
        },
      ],
    });

    const result = await getTrace("abc123");

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://cloudtrace.googleapis.com/v1/projects/test-project/traces/abc123"
    );
    expect(result.traceId).toBe("abc123");
    expect(result.spans).toHaveLength(1);
    expect(result.spans[0].name).toBe("root");
  });

  it("returns spans directly from trace response", async () => {
    mockGcpFetch.mockResolvedValue({
      projectId: "test-project",
      traceId: "abc456",
      spans: [],
    });

    const result = await getTrace("abc456");

    expect(result.traceId).toBe("abc456");
    expect(result.spans).toEqual([]);
  });
});
