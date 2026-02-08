import { useState, useMemo } from "react";
import { useMetricsQuery, useMetricDescriptors } from "@/hooks/useMetrics";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { TimeSeriesChart } from "@/components/TimeSeriesChart";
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

export function MetricsPage() {
  const [selectedMetric, setSelectedMetric] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRangePreset>("1h");
  const { data: descriptors, isLoading: loadingDescriptors } = useMetricDescriptors();
  const { mutate, data, isPending, error } = useMetricsQuery();

  const handleQuery = () => {
    if (!selectedMetric) return;
    const { startTime, endTime } = getTimeRange(timeRange);
    mutate({
      filter: `metric.type="${selectedMetric}"`,
      startTime,
      endTime,
    });
  };

  const chartOption = useMemo(() => {
    if (!data || data.timeSeries.length === 0) return null;

    const series = data.timeSeries.map((ts) => ({
      name: Object.values(ts.metric.labels).join(", ") || ts.metric.type,
      type: "line" as const,
      smooth: true,
      data: ts.points
        .map((p) => [
          new Date(p.interval.endTime).getTime(),
          p.value.doubleValue ?? Number(p.value.int64Value),
        ])
        .sort((a, b) => a[0] - b[0]),
    }));

    return {
      tooltip: { trigger: "axis" as const },
      xAxis: { type: "time" as const },
      yAxis: { type: "value" as const },
      series,
      grid: { left: 60, right: 20, top: 20, bottom: 40 },
    };
  }, [data]);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Metrics Explorer</h2>

      <Card className="p-4">
        <div className="flex items-center gap-3">
          {loadingDescriptors ? (
            <Skeleton className="h-9 w-64" />
          ) : (
            <Select value={selectedMetric} onValueChange={setSelectedMetric}>
              <SelectTrigger className="w-96">
                <SelectValue placeholder="Select a metric..." />
              </SelectTrigger>
              <SelectContent>
                {(descriptors ?? []).map((d) => (
                  <SelectItem key={d.type} value={d.type}>
                    {d.displayName || d.type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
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
          <Button onClick={handleQuery} disabled={isPending || !selectedMetric}>
            {isPending ? "Querying..." : "Query"}
          </Button>
        </div>
      </Card>

      {isPending && <Skeleton className="h-[400px] w-full" />}

      {error && (
        <Card className="p-4 border-critical/50">
          <p className="text-critical text-sm">{error.message}</p>
        </Card>
      )}

      {chartOption && (
        <Card className="p-4">
          <TimeSeriesChart option={chartOption} />
        </Card>
      )}

      {data && data.timeSeries.length === 0 && (
        <p className="text-muted-foreground text-sm">
          No time series data found for the selected metric and time range.
        </p>
      )}
    </div>
  );
}
