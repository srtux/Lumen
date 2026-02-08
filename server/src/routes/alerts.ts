/**
 * Alerts route module. Exposes GET /api/alerts/policies for listing alert
 * policies and GET /api/alerts/incidents for listing active incidents.
 */
import { Router } from "express";
import { listAlertPolicies, listIncidents } from "../services/alerting.js";

export const alertsRouter = Router();

alertsRouter.get("/policies", async (_req, res) => {
  try {
    const policies = await listAlertPolicies();
    res.json(policies);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});

alertsRouter.get("/incidents", async (_req, res) => {
  try {
    const incidents = await listIncidents();
    res.json(incidents);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    res.status(500).json({ message });
  }
});
