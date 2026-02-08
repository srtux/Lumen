import { describe, it, expect, vi, beforeEach } from "vitest";
import { api } from "@/lib/api";

describe("api", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  function mockFetchOk(data: unknown) {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(data),
    });
  }

  function mockFetchError(status: number, body: { message: string }) {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status,
      statusText: "Internal Server Error",
      json: () => Promise.resolve(body),
    });
  }

  describe("health()", () => {
    it("calls GET /api/health and returns parsed response", async () => {
      const responseData = { status: "ok", project: "test-project" };
      mockFetchOk(responseData);

      const result = await api.health();

      expect(fetch).toHaveBeenCalledWith("/api/health", {
        headers: { "Content-Type": "application/json" },
      });
      expect(result).toEqual(responseData);
    });
  });

  describe("logs.query()", () => {
    it("sends POST with correct body and returns parsed response", async () => {
      const request = {
        filter: 'resource.type="gce_instance"',
        pageSize: 100,
        orderBy: "timestamp desc",
      };
      const responseData = { entries: [], nextPageToken: undefined };
      mockFetchOk(responseData);

      const result = await api.logs.query(request);

      expect(fetch).toHaveBeenCalledWith("/api/logs/query", {
        headers: { "Content-Type": "application/json" },
        method: "POST",
        body: JSON.stringify(request),
      });
      expect(result).toEqual(responseData);
    });
  });

  describe("metrics.query()", () => {
    it("sends POST with correct body", async () => {
      const request = {
        filter: 'metric.type="compute.googleapis.com/instance/cpu/utilization"',
        startTime: "2024-01-01T00:00:00Z",
        endTime: "2024-01-01T01:00:00Z",
      };
      const responseData = { timeSeries: [] };
      mockFetchOk(responseData);

      const result = await api.metrics.query(request);

      expect(fetch).toHaveBeenCalledWith("/api/metrics/query", {
        headers: { "Content-Type": "application/json" },
        method: "POST",
        body: JSON.stringify(request),
      });
      expect(result).toEqual(responseData);
    });
  });

  describe("metrics.descriptors()", () => {
    it("sends GET without filter param when not provided", async () => {
      const responseData = [{ type: "metric/cpu", displayName: "CPU" }];
      mockFetchOk(responseData);

      const result = await api.metrics.descriptors();

      expect(fetch).toHaveBeenCalledWith("/api/metrics/descriptors", {
        headers: { "Content-Type": "application/json" },
      });
      expect(result).toEqual(responseData);
    });

    it("sends GET with encoded filter param when provided", async () => {
      const responseData = [{ type: "metric/cpu", displayName: "CPU" }];
      mockFetchOk(responseData);

      const result = await api.metrics.descriptors("compute");

      expect(fetch).toHaveBeenCalledWith("/api/metrics/descriptors?filter=compute", {
        headers: { "Content-Type": "application/json" },
      });
      expect(result).toEqual(responseData);
    });

    it("encodes special characters in the filter param", async () => {
      mockFetchOk([]);

      await api.metrics.descriptors("metric type=cpu");

      expect(fetch).toHaveBeenCalledWith("/api/metrics/descriptors?filter=metric%20type%3Dcpu", {
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  describe("traces.list()", () => {
    it("constructs correct query params with filter, startTime, endTime", async () => {
      mockFetchOk({ traces: [] });

      await api.traces.list({
        filter: "span:myspan",
        startTime: "2024-01-01T00:00:00Z",
        endTime: "2024-01-01T01:00:00Z",
      });

      const calledUrl = (fetch as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(calledUrl).toContain("/api/traces?");
      expect(calledUrl).toContain("filter=span%3Amyspan");
      expect(calledUrl).toContain("startTime=2024-01-01T00%3A00%3A00Z");
      expect(calledUrl).toContain("endTime=2024-01-01T01%3A00%3A00Z");
    });

    it("omits empty params", async () => {
      mockFetchOk({ traces: [] });

      await api.traces.list({});

      expect(fetch).toHaveBeenCalledWith("/api/traces", {
        headers: { "Content-Type": "application/json" },
      });
    });

    it("constructs URL with only filter when other params missing", async () => {
      mockFetchOk({ traces: [] });

      await api.traces.list({ filter: "test" });

      expect(fetch).toHaveBeenCalledWith("/api/traces?filter=test", {
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  describe("traces.get()", () => {
    it("calls correct URL with traceId", async () => {
      const responseData = { traceId: "abc123", spans: [] };
      mockFetchOk(responseData);

      const result = await api.traces.get("abc123");

      expect(fetch).toHaveBeenCalledWith("/api/traces/abc123", {
        headers: { "Content-Type": "application/json" },
      });
      expect(result).toEqual(responseData);
    });
  });

  describe("alerts.policies()", () => {
    it("calls GET /api/alerts/policies", async () => {
      const responseData = [
        { name: "policy1", displayName: "High CPU", enabled: { value: true }, conditions: [] },
      ];
      mockFetchOk(responseData);

      const result = await api.alerts.policies();

      expect(fetch).toHaveBeenCalledWith("/api/alerts/policies", {
        headers: { "Content-Type": "application/json" },
      });
      expect(result).toEqual(responseData);
    });
  });

  describe("alerts.incidents()", () => {
    it("calls GET /api/alerts/incidents", async () => {
      const responseData = [
        {
          name: "incident1",
          state: "OPEN",
          startedAt: "2024-01-01T00:00:00Z",
          policyName: "policy1",
        },
      ];
      mockFetchOk(responseData);

      const result = await api.alerts.incidents();

      expect(fetch).toHaveBeenCalledWith("/api/alerts/incidents", {
        headers: { "Content-Type": "application/json" },
      });
      expect(result).toEqual(responseData);
    });
  });

  describe("error handling", () => {
    it("throws Error with message from response body on non-ok response", async () => {
      mockFetchError(500, { message: "Something went wrong" });

      await expect(api.health()).rejects.toThrow("Something went wrong");
    });

    it("falls back to statusText when response body has no message", async () => {
      (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        json: () => Promise.resolve({}),
      });

      await expect(api.health()).rejects.toThrow("Internal Server Error");
    });

    it("falls back to statusText when json parsing fails", async () => {
      (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        json: () => Promise.reject(new Error("invalid json")),
      });

      await expect(api.health()).rejects.toThrow("Internal Server Error");
    });
  });
});
