import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLogs } from "@/hooks/useLogs";

vi.mock("@/lib/api", () => ({
  api: {
    logs: {
      query: vi.fn(),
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

describe("useLogs", () => {
  it("returns a mutation that calls api.logs.query with the given request", async () => {
    const mockResponse = {
      entries: [
        {
          insertId: "1",
          timestamp: "2024-01-01T00:00:00Z",
          severity: "INFO",
          logName: "test-log",
          resource: { type: "gce_instance", labels: {} },
          textPayload: "Test message",
        },
      ],
    };
    vi.mocked(api.logs.query).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useLogs(), {
      wrapper: createWrapper(),
    });

    const request = {
      filter: 'resource.type="gce_instance"',
      pageSize: 100,
      orderBy: "timestamp desc",
    };

    result.current.mutate(request);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(api.logs.query).toHaveBeenCalledWith(request);
    expect(result.current.data).toEqual(mockResponse);
  });

  it("handles mutation error", async () => {
    vi.mocked(api.logs.query).mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useLogs(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({ filter: "test" });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe("Network error");
  });
});
