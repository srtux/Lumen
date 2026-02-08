/**
 * Health check route module. Exposes GET /api/health to verify GCP
 * connectivity and project configuration by querying the Cloud Resource Manager API.
 */
import { Router } from "express";
import { gcpFetch, getProjectId } from "../lib/gcp-client.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    const projectId = await getProjectId();
    const project = await gcpFetch<{ projectId: string; name: string }>(
      `https://cloudresourcemanager.googleapis.com/v1/projects/${projectId}`
    );
    res.json({
      status: "ok",
      project: project.projectId,
      name: project.name,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(503).json({ status: "error", message });
  }
});
