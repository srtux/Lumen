import { describe, it, expect, vi, type Mock } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MetricsPage } from "@/pages/MetricsPage";

vi.mock("@/hooks/useMetrics", () => ({
  useMetricsQuery: vi.fn(),
  useMetricDescriptors: vi.fn(),
}));

// Mock TimeSeriesChart to avoid echarts canvas issues
vi.mock("@/components/TimeSeriesChart", () => ({
  TimeSeriesChart: ({ height }: { height?: string }) => (
    <div data-testid="timeseries-chart" style={{ height: height ?? "400px" }}>
      Chart
    </div>
  ),
}));

import { useMetricsQuery, useMetricDescriptors } from "@/hooks/useMetrics";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function renderMetricsPage() {
  return render(<MetricsPage />, { wrapper: createWrapper() });
}

describe("MetricsPage", () => {
  it("renders the Metrics Explorer heading", () => {
    (useMetricDescriptors as Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });
    (useMetricsQuery as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderMetricsPage();

    expect(screen.getByText("Metrics Explorer")).toBeInTheDocument();
  });

  it("shows loading skeleton while descriptors loading", () => {
    (useMetricDescriptors as Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
    });
    (useMetricsQuery as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderMetricsPage();

    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("renders metric descriptor select when loaded", () => {
    (useMetricDescriptors as Mock).mockReturnValue({
      data: [
        {
          type: "compute.googleapis.com/instance/cpu/utilization",
          displayName: "CPU Utilization",
          name: "cpu",
          description: "",
          metricKind: "GAUGE",
          valueType: "DOUBLE",
          unit: "1",
        },
      ],
      isLoading: false,
    });
    (useMetricsQuery as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderMetricsPage();

    // The Select placeholder should be rendered
    expect(screen.getByText("Select a metric...")).toBeInTheDocument();
  });

  it("renders query button disabled when no metric selected", () => {
    (useMetricDescriptors as Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });
    (useMetricsQuery as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderMetricsPage();

    const queryButton = screen.getByRole("button", { name: "Query" });
    expect(queryButton).toBeDisabled();
  });

  it("shows loading skeleton when query is pending", () => {
    (useMetricDescriptors as Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });
    (useMetricsQuery as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: true,
      error: null,
    });

    renderMetricsPage();

    expect(screen.getByRole("button", { name: "Querying..." })).toBeDisabled();
  });

  it("shows error message when query fails", () => {
    (useMetricDescriptors as Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });
    (useMetricsQuery as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: new Error("Metrics query failed"),
    });

    renderMetricsPage();

    expect(screen.getByText("Metrics query failed")).toBeInTheDocument();
  });

  it("shows chart when data with timeSeries is present", () => {
    (useMetricDescriptors as Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });
    (useMetricsQuery as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: {
        timeSeries: [
          {
            metric: {
              type: "compute.googleapis.com/instance/cpu/utilization",
              labels: { instance_name: "vm-1" },
            },
            resource: { type: "gce_instance", labels: {} },
            metricKind: "GAUGE",
            valueType: "DOUBLE",
            points: [
              {
                interval: {
                  startTime: "2024-01-01T00:00:00Z",
                  endTime: "2024-01-01T00:05:00Z",
                },
                value: { doubleValue: 0.5 },
              },
            ],
          },
        ],
      },
      isPending: false,
      error: null,
    });

    renderMetricsPage();

    expect(screen.getByTestId("timeseries-chart")).toBeInTheDocument();
  });

  it("shows no data message when timeSeries is empty", () => {
    (useMetricDescriptors as Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });
    (useMetricsQuery as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: { timeSeries: [] },
      isPending: false,
      error: null,
    });

    renderMetricsPage();

    expect(
      screen.getByText("No time series data found for the selected metric and time range.")
    ).toBeInTheDocument();
  });
});
