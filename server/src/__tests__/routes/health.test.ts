import { vi, describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../../lib/gcp-client.js", () => ({
  gcpFetch: vi.fn(),
  getProjectId: vi.fn(),
  getAccessToken: vi.fn(),
  gcpFetchPaginated: vi.fn(),
}));

import { gcpFetch, getProjectId } from "../../lib/gcp-client.js";
import { healthRouter } from "../../routes/health.js";

const mockGcpFetch = vi.mocked(gcpFetch);
const mockGetProjectId = vi.mocked(getProjectId);

const app = express();
app.use(express.json());
app.use("/", healthRouter);

describe("GET /", () => {
  it("returns 200 with project info on success", async () => {
    mockGetProjectId.mockResolvedValue("my-project");
    mockGcpFetch.mockResolvedValue({
      projectId: "my-project",
      name: "My Project",
    });

    const res = await request(app).get("/");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: "ok",
      project: "my-project",
      name: "My Project",
    });
    expect(mockGetProjectId).toHaveBeenCalledOnce();
    expect(mockGcpFetch).toHaveBeenCalledWith(
      "https://cloudresourcemanager.googleapis.com/v1/projects/my-project"
    );
  });

  it("returns 503 when getProjectId fails", async () => {
    mockGetProjectId.mockRejectedValue(new Error("No project ID found"));

    const res = await request(app).get("/");

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: "error",
      message: "No project ID found",
    });
  });

  it("returns 503 when gcpFetch fails", async () => {
    mockGetProjectId.mockResolvedValue("my-project");
    mockGcpFetch.mockRejectedValue(new Error("GCP API error 403: Forbidden"));

    const res = await request(app).get("/");

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: "error",
      message: "GCP API error 403: Forbidden",
    });
  });

  it("returns 503 with 'Unknown error' for non-Error throws", async () => {
    mockGetProjectId.mockRejectedValue("string error");

    const res = await request(app).get("/");

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      status: "error",
      message: "Unknown error",
    });
  });
});
