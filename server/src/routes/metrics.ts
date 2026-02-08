/**
 * Metrics route module. Exposes POST /api/metrics/query for time series
 * queries and GET /api/metrics/descriptors for listing available metrics.
 */
import { Router } from "express";
import { queryTimeSeries, listMetricDescriptors } from "../services/monitoring.js";
import type { MetricsQueryRequest } from "../../../shared/types/index.js";

export const metricsRouter = Router();

metricsRouter.post("/query", async (req, res) => {
  try {
    const request = req.body as MetricsQueryRequest;
    const result = await queryTimeSeries(request);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});

metricsRouter.get("/descriptors", async (req, res) => {
  try {
    const filter = req.query.filter as string | undefined;
    const descriptors = await listMetricDescriptors(filter);
    res.json(descriptors);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});
