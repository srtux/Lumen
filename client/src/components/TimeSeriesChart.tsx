/**
 * ECharts-based time series chart component. Renders line charts for
 * Cloud Monitoring metric data with dark theme, responsive resizing,
 * and declarative option updates.
 */
import { useRef, useEffect } from "react";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent, LegendComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import type { ComposeOption } from "echarts/core";
import type { LineSeriesOption } from "echarts/charts";
import type {
  GridComponentOption,
  TooltipComponentOption,
  LegendComponentOption,
} from "echarts/components";

echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

type ECOption = ComposeOption<
  LineSeriesOption | GridComponentOption | TooltipComponentOption | LegendComponentOption
>;

/** Props for the {@link TimeSeriesChart} component. */
interface TimeSeriesChartProps {
  /** ECharts option configuration defining the chart series, axes, and styling. */
  option: ECOption;
  /** CSS height for the chart container. Defaults to "400px". */
  height?: string;
}

/**
 * Renders a responsive ECharts line chart with dark theme. Initializes the
 * chart instance on mount, updates options reactively, and cleans up on unmount.
 */
export function TimeSeriesChart({ option, height = "400px" }: TimeSeriesChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!chartRef.current) return;
    instanceRef.current = echarts.init(chartRef.current, "dark");

    const handleResize = () => instanceRef.current?.resize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      instanceRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    if (instanceRef.current) {
      instanceRef.current.setOption(option, true);
    }
  }, [option]);

  return <div ref={chartRef} style={{ width: "100%", height }} />;
}
