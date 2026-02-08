import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTraceList, useTraceDetail } from "@/hooks/useTraces";

vi.mock("@/lib/api", () => ({
  api: {
    traces: {
      list: vi.fn(),
      get: vi.fn(),
    },
  },
}));

import { api } from "@/lib/api";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("useTraceList", () => {
  it("returns a mutation that calls api.traces.list with params", async () => {
    const mockResponse = {
      traces: [
        {
          traceId: "abc123",
          rootSpanName: "GET /api/test",
          durationMs: 150,
          startTime: "2024-01-01T00:00:00Z",
          spanCount: 3,
        },
      ],
    };
    vi.mocked(api.traces.list).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useTraceList(), {
      wrapper: createWrapper(),
    });

    const params = {
      filter: "span:test",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
    };

    result.current.mutate(params);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(api.traces.list).toHaveBeenCalledWith(params);
    expect(result.current.data).toEqual(mockResponse);
  });

  it("handles mutation error", async () => {
    vi.mocked(api.traces.list).mockRejectedValue(new Error("Trace error"));

    const { result } = renderHook(() => useTraceList(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({});

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe("Trace error");
  });
});

describe("useTraceDetail", () => {
  it("returns a mutation that calls api.traces.get with traceId", async () => {
    const mockResponse = {
      traceId: "abc123",
      spans: [
        {
          spanId: "span1",
          name: "GET /api/test",
          startTime: "2024-01-01T00:00:00Z",
          endTime: "2024-01-01T00:00:00.150Z",
        },
      ],
    };
    vi.mocked(api.traces.get).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useTraceDetail(), {
      wrapper: createWrapper(),
    });

    result.current.mutate("abc123");

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(api.traces.get).toHaveBeenCalledWith("abc123");
    expect(result.current.data).toEqual(mockResponse);
  });

  it("handles mutation error", async () => {
    vi.mocked(api.traces.get).mockRejectedValue(new Error("Not found"));

    const { result } = renderHook(() => useTraceDetail(), {
      wrapper: createWrapper(),
    });

    result.current.mutate("invalid-id");

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe("Not found");
  });
});
