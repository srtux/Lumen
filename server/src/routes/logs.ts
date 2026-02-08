/**
 * Logs route module. Exposes POST /api/logs/query to query Cloud Logging
 * entries with filter, pagination, and ordering support.
 */
import { Router } from "express";
import { queryLogs } from "../services/logging.js";
import type { LogQueryRequest } from "../../../shared/types/index.js";

export const logsRouter = Router();

logsRouter.post("/query", async (req, res) => {
  try {
    const request = req.body as LogQueryRequest;
    const result = await queryLogs(request);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});
