import { vi, describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/monitoring.js", () => ({
  queryTimeSeries: vi.fn(),
  listMetricDescriptors: vi.fn(),
}));

import { queryTimeSeries, listMetricDescriptors } from "../../services/monitoring.js";
import { metricsRouter } from "../../routes/metrics.js";

const mockQueryTimeSeries = vi.mocked(queryTimeSeries);
const mockListMetricDescriptors = vi.mocked(listMetricDescriptors);

const app = express();
app.use(express.json());
app.use("/", metricsRouter);

describe("POST /query", () => {
  it("passes request body to queryTimeSeries and returns result", async () => {
    const mockResponse = {
      timeSeries: [
        {
          metric: { type: "cpu", labels: {} },
          resource: { type: "gce_instance", labels: {} },
          metricKind: "GAUGE",
          valueType: "DOUBLE",
          points: [],
        },
      ],
    };
    mockQueryTimeSeries.mockResolvedValue(mockResponse);

    const requestBody = {
      filter: "metric.type=cpu",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
    };

    const res = await request(app).post("/query").send(requestBody);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(mockResponse);
    expect(mockQueryTimeSeries).toHaveBeenCalledWith(requestBody);
  });

  it("handles errors with 500", async () => {
    mockQueryTimeSeries.mockRejectedValue(new Error("GCP API error 403: Forbidden"));

    const res = await request(app)
      .post("/query")
      .send({ filter: "test", startTime: "a", endTime: "b" });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "GCP API error 403: Forbidden" });
  });

  it("returns 'Unknown error' for non-Error throws", async () => {
    mockQueryTimeSeries.mockRejectedValue(42);

    const res = await request(app)
      .post("/query")
      .send({ filter: "test", startTime: "a", endTime: "b" });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Unknown error" });
  });
});

describe("GET /descriptors", () => {
  it("passes filter query param and returns descriptors", async () => {
    const descriptors = [
      {
        name: "projects/p/metricDescriptors/cpu",
        type: "cpu",
        displayName: "CPU",
        description: "CPU usage",
        metricKind: "GAUGE",
        valueType: "DOUBLE",
        unit: "1",
      },
    ];
    mockListMetricDescriptors.mockResolvedValue(descriptors);

    const res = await request(app).get("/descriptors").query({ filter: "metric.type=cpu" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(descriptors);
    expect(mockListMetricDescriptors).toHaveBeenCalledWith("metric.type=cpu");
  });

  it("calls with undefined filter when no query param", async () => {
    mockListMetricDescriptors.mockResolvedValue([]);

    const res = await request(app).get("/descriptors");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
    expect(mockListMetricDescriptors).toHaveBeenCalledWith(undefined);
  });

  it("handles errors with 500", async () => {
    mockListMetricDescriptors.mockRejectedValue(new Error("Service unavailable"));

    const res = await request(app).get("/descriptors");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Service unavailable" });
  });
});
