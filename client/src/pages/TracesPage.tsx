import { useState } from "react";
import { useTraceList, useTraceDetail } from "@/hooks/useTraces";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { TimeRangePreset, Span } from "../../../shared/types/index.js";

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

function buildSpanTree(spans: Span[]) {
  const byParent = new Map<string, Span[]>();
  const roots: Span[] = [];

  for (const span of spans) {
    if (!span.parentSpanId) {
      roots.push(span);
    } else {
      const children = byParent.get(span.parentSpanId) ?? [];
      children.push(span);
      byParent.set(span.parentSpanId, children);
    }
  }

  function renderSpan(span: Span, depth: number): React.ReactNode {
    const durationMs = new Date(span.endTime).getTime() - new Date(span.startTime).getTime();
    const children = byParent.get(span.spanId) ?? [];
    return (
      <div key={span.spanId}>
        <div
          className="flex items-center gap-2 py-1 text-sm font-mono"
          style={{ paddingLeft: `${depth * 20}px` }}
        >
          <span className="text-muted-foreground text-xs">{span.spanId.substring(0, 8)}</span>
          <span className="text-foreground">{span.name}</span>
          <span className="text-muted-foreground text-xs">{durationMs}ms</span>
          {span.kind && <span className="text-trace text-xs">{span.kind}</span>}
        </div>
        {children.map((child) => renderSpan(child, depth + 1))}
      </div>
    );
  }

  return roots.map((root) => renderSpan(root, 0));
}

export function TracesPage() {
  const [filter, setFilter] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRangePreset>("1h");
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);

  const traceList = useTraceList();
  const traceDetail = useTraceDetail();

  const handleSearch = () => {
    const { startTime, endTime } = getTimeRange(timeRange);
    traceList.mutate({
      filter: filter || undefined,
      startTime,
      endTime,
    });
    setSelectedTraceId(null);
  };

  const handleTraceClick = (traceId: string) => {
    setSelectedTraceId(traceId);
    traceDetail.mutate(traceId);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Traces Explorer</h2>

      <Card className="p-4">
        <div className="flex items-center gap-3">
          <Input
            placeholder="Filter (optional)"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="flex-1 font-mono text-sm"
          />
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
          <Button onClick={handleSearch} disabled={traceList.isPending}>
            {traceList.isPending ? "Searching..." : "Search"}
          </Button>
        </div>
      </Card>

      {traceList.isPending && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      )}

      {traceList.error && (
        <Card className="p-4 border-critical/50">
          <p className="text-critical text-sm">{traceList.error.message}</p>
        </Card>
      )}

      {traceList.data && traceList.data.traces.length === 0 && (
        <p className="text-muted-foreground text-sm">
          No traces found for the given filter and time range.
        </p>
      )}

      {traceList.data && traceList.data.traces.length > 0 && (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-36">Trace ID</TableHead>
                <TableHead>Root Span</TableHead>
                <TableHead className="w-24">Duration</TableHead>
                <TableHead className="w-44">Start Time</TableHead>
                <TableHead className="w-20">Spans</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {traceList.data.traces.map((trace) => (
                <TableRow
                  key={trace.traceId}
                  className="cursor-pointer"
                  onClick={() => handleTraceClick(trace.traceId)}
                >
                  <TableCell className="font-mono text-xs text-trace">
                    {trace.traceId.substring(0, 12)}...
                  </TableCell>
                  <TableCell className="font-mono text-xs">{trace.rootSpanName}</TableCell>
                  <TableCell className="text-xs">{trace.durationMs}ms</TableCell>
                  <TableCell className="font-mono text-xs">
                    {new Date(trace.startTime).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-xs">{trace.spanCount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {selectedTraceId && (
        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3">
            Trace: {selectedTraceId.substring(0, 16)}...
          </h3>
          {traceDetail.isPending && <Skeleton className="h-40 w-full" />}
          {traceDetail.error && (
            <p className="text-critical text-sm">{traceDetail.error.message}</p>
          )}
          {traceDetail.data && (
            <div className="border rounded-md p-3">{buildSpanTree(traceDetail.data.spans)}</div>
          )}
        </Card>
      )}
    </div>
  );
}
