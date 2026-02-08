import { useState } from "react";
import { useLogs } from "@/hooks/useLogs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import type { TimeRangePreset } from "../../../shared/types/index.js";

function getTimeRange(preset: TimeRangePreset) {
  const now = new Date();
  const hours: Record<TimeRangePreset, number> = {
    "1h": 1,
    "6h": 6,
    "24h": 24,
    "7d": 168,
  };
  const startTime = new Date(now.getTime() - hours[preset] * 60 * 60 * 1000);
  return { startTime: startTime.toISOString(), endTime: now.toISOString() };
}

const severityColors: Record<string, string> = {
  EMERGENCY: "text-critical",
  ALERT: "text-critical",
  CRITICAL: "text-critical",
  ERROR: "text-critical",
  WARNING: "text-degraded",
  NOTICE: "text-foreground",
  INFO: "text-healthy",
  DEBUG: "text-muted-foreground",
  DEFAULT: "text-muted-foreground",
};

export function LogsPage() {
  const [filter, setFilter] = useState('resource.type="gce_instance"');
  const [timeRange, setTimeRange] = useState<TimeRangePreset>("1h");
  const { mutate, data, isPending, error } = useLogs();

  const handleQuery = () => {
    const { startTime, endTime } = getTimeRange(timeRange);
    const timeFilter = `timestamp>="${startTime}" AND timestamp<="${endTime}"`;
    const fullFilter = filter ? `${filter} AND ${timeFilter}` : timeFilter;
    mutate({ filter: fullFilter, pageSize: 100, orderBy: "timestamp desc" });
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Logs Explorer</h2>

      <Card className="p-4 space-y-3">
        <Textarea
          placeholder='e.g. resource.type="gce_instance" severity="ERROR"'
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="font-mono text-sm"
          rows={3}
        />
        <div className="flex items-center gap-3">
          <Select value={timeRange} onValueChange={(v) => setTimeRange(v as TimeRangePreset)}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1h">Last 1 hour</SelectItem>
              <SelectItem value="6h">Last 6 hours</SelectItem>
              <SelectItem value="24h">Last 24 hours</SelectItem>
              <SelectItem value="7d">Last 7 days</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={handleQuery} disabled={isPending}>
            {isPending ? "Querying..." : "Query"}
          </Button>
        </div>
      </Card>

      {isPending && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      )}

      {error && (
        <Card className="p-4 border-critical/50">
          <p className="text-critical text-sm">{error.message}</p>
        </Card>
      )}

      {data && data.entries.length === 0 && (
        <p className="text-muted-foreground text-sm">
          No log entries found for the given filter and time range.
        </p>
      )}

      {data && data.entries.length > 0 && (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-52">Timestamp</TableHead>
                <TableHead className="w-24">Severity</TableHead>
                <TableHead>Message</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.entries.map((entry) => (
                <TableRow key={entry.insertId}>
                  <TableCell className="font-mono text-xs">
                    {new Date(entry.timestamp).toLocaleString()}
                  </TableCell>
                  <TableCell
                    className={`text-xs font-medium ${severityColors[entry.severity] ?? ""}`}
                  >
                    {entry.severity}
                  </TableCell>
                  <TableCell className="font-mono text-xs max-w-lg truncate">
                    {entry.textPayload ??
                      (entry.jsonPayload ? JSON.stringify(entry.jsonPayload) : "—")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
