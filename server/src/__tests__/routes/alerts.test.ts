import { vi, describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/alerting.js", () => ({
  listAlertPolicies: vi.fn(),
  listIncidents: vi.fn(),
}));

import { listAlertPolicies, listIncidents } from "../../services/alerting.js";
import { alertsRouter } from "../../routes/alerts.js";

const mockListAlertPolicies = vi.mocked(listAlertPolicies);
const mockListIncidents = vi.mocked(listIncidents);

const app = express();
app.use(express.json());
app.use("/", alertsRouter);

describe("GET /policies", () => {
  it("returns policies array", async () => {
    const policies = [
      {
        name: "projects/p/alertPolicies/1",
        displayName: "High CPU",
        enabled: { value: true },
        conditions: [],
        combiner: "OR",
      },
    ];
    mockListAlertPolicies.mockResolvedValue(policies);

    const res = await request(app).get("/policies");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(policies);
    expect(mockListAlertPolicies).toHaveBeenCalledOnce();
  });

  it("returns empty array when no policies", async () => {
    mockListAlertPolicies.mockResolvedValue([]);

    const res = await request(app).get("/policies");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("handles errors with 500", async () => {
    mockListAlertPolicies.mockRejectedValue(new Error("GCP error"));

    const res = await request(app).get("/policies");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "GCP error" });
  });

  it("returns 'Unknown error' for non-Error throws", async () => {
    mockListAlertPolicies.mockRejectedValue(false);

    const res = await request(app).get("/policies");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Unknown error" });
  });
});

describe("GET /incidents", () => {
  it("returns incidents array", async () => {
    const incidents = [
      {
        name: "projects/p/incidents/1",
        state: "OPEN",
        startedAt: "2024-01-01T00:00:00Z",
        policyName: "projects/p/alertPolicies/1",
        summary: "High CPU usage",
      },
    ];
    mockListIncidents.mockResolvedValue(incidents);

    const res = await request(app).get("/incidents");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(incidents);
    expect(mockListIncidents).toHaveBeenCalledOnce();
  });

  it("returns empty array when no incidents", async () => {
    mockListIncidents.mockResolvedValue([]);

    const res = await request(app).get("/incidents");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("handles errors with 500", async () => {
    mockListIncidents.mockRejectedValue(new Error("Service down"));

    const res = await request(app).get("/incidents");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Service down" });
  });

  it("returns 'Unknown error' for non-Error throws", async () => {
    mockListIncidents.mockRejectedValue(0);

    const res = await request(app).get("/incidents");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Unknown error" });
  });
});
