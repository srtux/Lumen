/**
 * Traces route module. Exposes GET /api/traces for listing trace summaries
 * and GET /api/traces/:traceId for fetching individual trace details.
 */
import { Router } from "express";
import { listTraces, getTrace } from "../services/tracing.js";

export const tracesRouter = Router();

tracesRouter.get("/", async (req, res) => {
  try {
    const filter = req.query.filter as string | undefined;
    const startTime = req.query.startTime as string | undefined;
    const endTime = req.query.endTime as string | undefined;
    const result = await listTraces(filter, startTime, endTime);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});

tracesRouter.get("/:traceId", async (req, res) => {
  try {
    const result = await getTrace(req.params.traceId);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});
