/**
 * Express server entry point for the Lumen API. Loads environment variables
 * from .env, configures CORS for the Vite dev server, and mounts all
 * API route handlers under /api/*.
 */
import dotenv from "dotenv";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, "../../.env") });
import express from "express";
import cors from "cors";
import { healthRouter } from "./routes/health.js";
import { logsRouter } from "./routes/logs.js";
import { metricsRouter } from "./routes/metrics.js";
import { tracesRouter } from "./routes/traces.js";
import { alertsRouter } from "./routes/alerts.js";

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

app.use("/api/health", healthRouter);
app.use("/api/logs", logsRouter);
app.use("/api/metrics", metricsRouter);
app.use("/api/traces", tracesRouter);
app.use("/api/alerts", alertsRouter);

app.listen(PORT, () => {
  console.log(`Lumen server running on http://localhost:${PORT}`);
});
