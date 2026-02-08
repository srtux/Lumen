import { vi, describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/logging.js", () => ({
  queryLogs: vi.fn(),
}));

import { queryLogs } from "../../services/logging.js";
import { logsRouter } from "../../routes/logs.js";

const mockQueryLogs = vi.mocked(queryLogs);

const app = express();
app.use(express.json());
app.use("/", logsRouter);

describe("POST /query", () => {
  it("passes request body to queryLogs and returns result", async () => {
    const mockResponse = {
      entries: [
        {
          insertId: "abc",
          timestamp: "2024-01-01T00:00:00Z",
          severity: "ERROR",
          logName: "test-log",
          resource: { type: "global", labels: {} },
        },
      ],
      nextPageToken: "next",
    };
    mockQueryLogs.mockResolvedValue(mockResponse);

    const requestBody = {
      filter: 'severity="ERROR"',
      pageSize: 50,
    };

    const res = await request(app).post("/query").send(requestBody);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(mockResponse);
    expect(mockQueryLogs).toHaveBeenCalledWith(requestBody);
  });

  it("handles service errors with 500", async () => {
    mockQueryLogs.mockRejectedValue(new Error("GCP API error 500: Internal"));

    const res = await request(app).post("/query").send({ filter: "test" });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      message: "GCP API error 500: Internal",
    });
  });

  it("returns 'Unknown error' for non-Error throws", async () => {
    mockQueryLogs.mockRejectedValue("unexpected");

    const res = await request(app).post("/query").send({ filter: "test" });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Unknown error" });
  });

  it("passes all optional fields in request body", async () => {
    mockQueryLogs.mockResolvedValue({ entries: [] });

    const requestBody = {
      filter: "test",
      pageSize: 25,
      orderBy: "timestamp asc",
      pageToken: "token-123",
    };

    const res = await request(app).post("/query").send(requestBody);

    expect(res.status).toBe(200);
    expect(mockQueryLogs).toHaveBeenCalledWith(requestBody);
  });
});
