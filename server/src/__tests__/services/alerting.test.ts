import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("../../lib/gcp-client.js", () => ({
  gcpFetch: vi.fn(),
  getProjectId: vi.fn(),
  getAccessToken: vi.fn(),
  gcpFetchPaginated: vi.fn(),
}));

import { gcpFetch, getProjectId } from "../../lib/gcp-client.js";
import { listAlertPolicies, listIncidents } from "../../services/alerting.js";

const mockGcpFetch = vi.mocked(gcpFetch);
const mockGetProjectId = vi.mocked(getProjectId);

beforeEach(() => {
  mockGetProjectId.mockResolvedValue("test-project");
});

describe("listAlertPolicies", () => {
  it("calls correct URL and returns policies", async () => {
    const policies = [
      {
        name: "projects/test-project/alertPolicies/123",
        displayName: "High CPU",
        enabled: { value: true },
        conditions: [
          {
            displayName: "CPU > 80%",
            name: "projects/test-project/alertPolicies/123/conditions/1",
            conditionThreshold: {
              filter: 'metric.type="compute.googleapis.com/instance/cpu/utilization"',
              comparison: "COMPARISON_GT",
              thresholdValue: 0.8,
              duration: "60s",
            },
          },
        ],
        combiner: "OR",
      },
    ];

    mockGcpFetch.mockResolvedValue({ alertPolicies: policies });

    const result = await listAlertPolicies();

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://monitoring.googleapis.com/v3/projects/test-project/alertPolicies"
    );
    expect(result).toEqual(policies);
  });

  it("handles empty response", async () => {
    mockGcpFetch.mockResolvedValue({});

    const result = await listAlertPolicies();

    expect(result).toEqual([]);
  });

  it("handles response with empty alertPolicies array", async () => {
    mockGcpFetch.mockResolvedValue({ alertPolicies: [] });

    const result = await listAlertPolicies();

    expect(result).toEqual([]);
  });
});

describe("listIncidents", () => {
  it("calls correct URL and returns incidents", async () => {
    const incidents = [
      {
        name: "projects/test-project/incidents/456",
        state: "OPEN",
        startedAt: "2024-01-01T00:00:00Z",
        policyName: "projects/test-project/alertPolicies/123",
        summary: "CPU is high",
      },
    ];

    mockGcpFetch.mockResolvedValue({ incidents });

    const result = await listIncidents();

    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://monitoring.googleapis.com/v3/projects/test-project/incidents"
    );
    expect(result).toEqual(incidents);
  });

  it("returns empty array on error (best-effort)", async () => {
    mockGcpFetch.mockRejectedValue(new Error("API not available"));

    const result = await listIncidents();

    expect(result).toEqual([]);
  });

  it("handles empty response", async () => {
    mockGcpFetch.mockResolvedValue({});

    const result = await listIncidents();

    expect(result).toEqual([]);
  });

  it("returns empty array when getProjectId fails", async () => {
    mockGetProjectId.mockRejectedValue(new Error("No project"));

    const result = await listIncidents();

    expect(result).toEqual([]);
  });
});
