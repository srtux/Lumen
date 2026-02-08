import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMetricsQuery, useMetricDescriptors } from "@/hooks/useMetrics";

vi.mock("@/lib/api", () => ({
  api: {
    metrics: {
      query: vi.fn(),
      descriptors: vi.fn(),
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

describe("useMetricsQuery", () => {
  it("returns a mutation that calls api.metrics.query with the given request", async () => {
    const mockResponse = { timeSeries: [], nextPageToken: undefined };
    vi.mocked(api.metrics.query).mockResolvedValue(mockResponse);

    const { result } = renderHook(() => useMetricsQuery(), {
      wrapper: createWrapper(),
    });

    const request = {
      filter: 'metric.type="compute.googleapis.com/instance/cpu/utilization"',
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
    };

    result.current.mutate(request);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(api.metrics.query).toHaveBeenCalledWith(request);
    expect(result.current.data).toEqual(mockResponse);
  });

  it("handles mutation error", async () => {
    vi.mocked(api.metrics.query).mockRejectedValue(new Error("Query failed"));

    const { result } = renderHook(() => useMetricsQuery(), {
      wrapper: createWrapper(),
    });

    result.current.mutate({
      filter: "test",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe("Query failed");
  });
});

describe("useMetricDescriptors", () => {
  it("auto-fetches metric descriptors on mount", async () => {
    const mockDescriptors = [
      {
        name: "projects/test/metricDescriptors/cpu",
        type: "compute.googleapis.com/instance/cpu/utilization",
        displayName: "CPU Utilization",
        description: "CPU utilization",
        metricKind: "GAUGE",
        valueType: "DOUBLE",
        unit: "1",
      },
    ];
    vi.mocked(api.metrics.descriptors).mockResolvedValue(mockDescriptors);

    const { result } = renderHook(() => useMetricDescriptors(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(api.metrics.descriptors).toHaveBeenCalledWith();
    expect(result.current.data).toEqual(mockDescriptors);
  });

  it("handles fetch error", async () => {
    vi.mocked(api.metrics.descriptors).mockRejectedValue(new Error("Failed to load"));

    const { result } = renderHook(() => useMetricDescriptors(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe("Failed to load");
  });
});
