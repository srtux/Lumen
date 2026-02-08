import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("../../lib/gcp-client.js", () => ({
  gcpFetch: vi.fn(),
  getProjectId: vi.fn(),
  getAccessToken: vi.fn(),
  gcpFetchPaginated: vi.fn(),
}));

import { gcpFetch, getProjectId } from "../../lib/gcp-client.js";
import { queryTimeSeries, listMetricDescriptors } from "../../services/monitoring.js";

const mockGcpFetch = vi.mocked(gcpFetch);
const mockGetProjectId = vi.mocked(getProjectId);

beforeEach(() => {
  mockGetProjectId.mockResolvedValue("test-project");
});

describe("queryTimeSeries", () => {
  it("sends correct params including filter, interval", async () => {
    mockGcpFetch.mockResolvedValue({
      timeSeries: [
        {
          metric: { type: "compute.googleapis.com/instance/cpu/utilization", labels: {} },
          resource: { type: "gce_instance", labels: {} },
          metricKind: "GAUGE",
          valueType: "DOUBLE",
          points: [],
        },
      ],
    });

    const result = await queryTimeSeries({
      filter: 'metric.type="compute.googleapis.com/instance/cpu/utilization"',
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
    });

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://monitoring.googleapis.com/v3/projects/test-project/timeSeries",
      {
        params: {
          filter: 'metric.type="compute.googleapis.com/instance/cpu/utilization"',
          "interval.startTime": "2024-01-01T00:00:00Z",
          "interval.endTime": "2024-01-01T01:00:00Z",
        },
      }
    );
    expect(result.timeSeries).toHaveLength(1);
    expect(result.timeSeries[0].metric.type).toBe(
      "compute.googleapis.com/instance/cpu/utilization"
    );
  });

  it("includes aggregation params when provided", async () => {
    mockGcpFetch.mockResolvedValue({ timeSeries: [] });

    await queryTimeSeries({
      filter: "metric.type=test",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
      aggregation: {
        alignmentPeriod: "60s",
        perSeriesAligner: "ALIGN_MEAN",
      },
    });

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://monitoring.googleapis.com/v3/projects/test-project/timeSeries",
      {
        params: {
          filter: "metric.type=test",
          "interval.startTime": "2024-01-01T00:00:00Z",
          "interval.endTime": "2024-01-01T01:00:00Z",
          "aggregation.alignmentPeriod": "60s",
          "aggregation.perSeriesAligner": "ALIGN_MEAN",
        },
      }
    );
  });

  it("includes crossSeriesReducer when provided", async () => {
    mockGcpFetch.mockResolvedValue({ timeSeries: [] });

    await queryTimeSeries({
      filter: "test",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
      aggregation: {
        alignmentPeriod: "60s",
        perSeriesAligner: "ALIGN_MEAN",
        crossSeriesReducer: "REDUCE_SUM",
      },
    });

    expect(mockGcpFetch).toHaveBeenLastCalledWith(
      "https://monitoring.googleapis.com/v3/projects/test-project/timeSeries",
      {
        params: expect.objectContaining({
          "aggregation.crossSeriesReducer": "REDUCE_SUM",
        }),
      }
    );
  });

  it("includes groupByFields when provided", async () => {
    mockGcpFetch.mockResolvedValue({ timeSeries: [] });

    await queryTimeSeries({
      filter: "test",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
      aggregation: {
        alignmentPeriod: "60s",
        perSeriesAligner: "ALIGN_MEAN",
        groupByFields: ["resource.label.zone"],
      },
    });

    expect(mockGcpFetch).toHaveBeenLastCalledWith(
      "https://monitoring.googleapis.com/v3/projects/test-project/timeSeries",
      {
        params: expect.objectContaining({
          "aggregation.groupByFields": "resource.label.zone",
        }),
      }
    );
  });

  it("handles empty timeSeries response", async () => {
    mockGcpFetch.mockResolvedValue({});

    const result = await queryTimeSeries({
      filter: "test",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
    });

    expect(result.timeSeries).toEqual([]);
    expect(result.nextPageToken).toBeUndefined();
  });

  it("passes through nextPageToken", async () => {
    mockGcpFetch.mockResolvedValue({
      timeSeries: [],
      nextPageToken: "page2",
    });

    const result = await queryTimeSeries({
      filter: "test",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
    });

    expect(result.nextPageToken).toBe("page2");
  });
});

describe("listMetricDescriptors", () => {
  it("calls correct URL without filter", async () => {
    mockGcpFetch.mockResolvedValue({
      metricDescriptors: [
        {
          name: "projects/test-project/metricDescriptors/compute.googleapis.com/instance/cpu/utilization",
          type: "compute.googleapis.com/instance/cpu/utilization",
          displayName: "CPU utilization",
          description: "CPU utilization",
          metricKind: "GAUGE",
          valueType: "DOUBLE",
          unit: "1",
        },
      ],
    });

    const descriptors = await listMetricDescriptors();

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://monitoring.googleapis.com/v3/projects/test-project/metricDescriptors",
      { params: {} }
    );
    expect(descriptors).toHaveLength(1);
    expect(descriptors[0].type).toBe("compute.googleapis.com/instance/cpu/utilization");
  });

  it("sends filter param when provided", async () => {
    mockGcpFetch.mockResolvedValue({ metricDescriptors: [] });

    await listMetricDescriptors('metric.type=starts_with("compute")');

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://monitoring.googleapis.com/v3/projects/test-project/metricDescriptors",
      {
        params: { filter: 'metric.type=starts_with("compute")' },
      }
    );
  });

  it("handles empty response", async () => {
    mockGcpFetch.mockResolvedValue({});

    const descriptors = await listMetricDescriptors();

    expect(descriptors).toEqual([]);
  });

  it("handles response with empty metricDescriptors array", async () => {
    mockGcpFetch.mockResolvedValue({ metricDescriptors: [] });

    const descriptors = await listMetricDescriptors();

    expect(descriptors).toEqual([]);
  });
});
