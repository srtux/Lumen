import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAlertPolicies, useIncidents } from "@/hooks/useAlerts";

vi.mock("@/lib/api", () => ({
  api: {
    alerts: {
      policies: vi.fn(),
      incidents: vi.fn(),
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

describe("useAlertPolicies", () => {
  it("auto-fetches policies on mount", async () => {
    const mockPolicies = [
      {
        name: "projects/test/alertPolicies/1",
        displayName: "High CPU",
        enabled: { value: true },
        conditions: [
          {
            displayName: "CPU > 90%",
            name: "conditions/1",
          },
        ],
        combiner: "OR",
      },
    ];
    vi.mocked(api.alerts.policies).mockResolvedValue(mockPolicies);

    const { result } = renderHook(() => useAlertPolicies(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(api.alerts.policies).toHaveBeenCalled();
    expect(result.current.data).toEqual(mockPolicies);
  });

  it("handles fetch error", async () => {
    vi.mocked(api.alerts.policies).mockRejectedValue(new Error("Failed to load policies"));

    const { result } = renderHook(() => useAlertPolicies(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe("Failed to load policies");
  });
});

describe("useIncidents", () => {
  it("auto-fetches incidents on mount", async () => {
    const mockIncidents = [
      {
        name: "projects/test/incidents/1",
        state: "OPEN",
        startedAt: "2024-01-01T00:00:00Z",
        policyName: "projects/test/alertPolicies/1",
        summary: "CPU is over 90%",
        resourceName: "instance-1",
      },
    ];
    vi.mocked(api.alerts.incidents).mockResolvedValue(mockIncidents);

    const { result } = renderHook(() => useIncidents(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(api.alerts.incidents).toHaveBeenCalled();
    expect(result.current.data).toEqual(mockIncidents);
  });

  it("handles fetch error", async () => {
    vi.mocked(api.alerts.incidents).mockRejectedValue(new Error("Failed to load incidents"));

    const { result } = renderHook(() => useIncidents(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error?.message).toBe("Failed to load incidents");
  });
});
