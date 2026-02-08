import { vi, describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../services/tracing.js", () => ({
  listTraces: vi.fn(),
  getTrace: vi.fn(),
}));

import { listTraces, getTrace } from "../../services/tracing.js";
import { tracesRouter } from "../../routes/traces.js";

const mockListTraces = vi.mocked(listTraces);
const mockGetTrace = vi.mocked(getTrace);

const app = express();
app.use(express.json());
app.use("/", tracesRouter);

describe("GET /", () => {
  it("passes query params to listTraces and returns result", async () => {
    const mockResponse = {
      traces: [
        {
          traceId: "trace-1",
          rootSpanName: "GET /api",
          durationMs: 150,
          startTime: "2024-01-01T00:00:00Z",
          spanCount: 3,
        },
      ],
    };
    mockListTraces.mockResolvedValue(mockResponse);

    const res = await request(app).get("/").query({
      filter: "span:test",
      startTime: "2024-01-01T00:00:00Z",
      endTime: "2024-01-01T01:00:00Z",
    });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(mockResponse);
    expect(mockListTraces).toHaveBeenCalledWith(
      "span:test",
      "2024-01-01T00:00:00Z",
      "2024-01-01T01:00:00Z"
    );
  });

  it("passes undefined when no query params are provided", async () => {
    mockListTraces.mockResolvedValue({ traces: [] });

    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(mockListTraces).toHaveBeenCalledWith(undefined, undefined, undefined);
  });

  it("handles errors with 500", async () => {
    mockListTraces.mockRejectedValue(new Error("Trace API failed"));

    const res = await request(app).get("/");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Trace API failed" });
  });

  it("returns 'Unknown error' for non-Error throws", async () => {
    mockListTraces.mockRejectedValue(null);

    const res = await request(app).get("/");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Unknown error" });
  });
});

describe("GET /:traceId", () => {
  it("passes traceId param to getTrace and returns result", async () => {
    const mockResponse = {
      traceId: "trace-abc",
      spans: [
        {
          spanId: "span-1",
          name: "root",
          startTime: "2024-01-01T00:00:00Z",
          endTime: "2024-01-01T00:00:01Z",
        },
      ],
    };
    mockGetTrace.mockResolvedValue(mockResponse);

    const res = await request(app).get("/trace-abc");

    expect(res.status).toBe(200);
    expect(res.body).toEqual(mockResponse);
    expect(mockGetTrace).toHaveBeenCalledWith("trace-abc");
  });

  it("handles errors with 500", async () => {
    mockGetTrace.mockRejectedValue(new Error("Trace not found"));

    const res = await request(app).get("/trace-xyz");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Trace not found" });
  });

  it("returns 'Unknown error' for non-Error throws", async () => {
    mockGetTrace.mockRejectedValue(undefined);

    const res = await request(app).get("/trace-xyz");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Unknown error" });
  });
});
