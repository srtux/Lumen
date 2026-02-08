import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";

// Mock echarts before importing the component
vi.mock("echarts/core", () => ({
  init: vi.fn(() => ({
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
  })),
  use: vi.fn(),
}));

vi.mock("echarts/charts", () => ({
  LineChart: "LineChart",
}));

vi.mock("echarts/components", () => ({
  GridComponent: "GridComponent",
  TooltipComponent: "TooltipComponent",
  LegendComponent: "LegendComponent",
}));

vi.mock("echarts/renderers", () => ({
  CanvasRenderer: "CanvasRenderer",
}));

import { TimeSeriesChart } from "@/components/TimeSeriesChart";

describe("TimeSeriesChart", () => {
  it("renders a div with default height of 400px", () => {
    const option = {
      xAxis: { type: "time" as const },
      yAxis: { type: "value" as const },
      series: [],
    };

    const { container } = render(<TimeSeriesChart option={option} />);
    const chartDiv = container.firstChild as HTMLElement;

    expect(chartDiv).toBeInTheDocument();
    expect(chartDiv.tagName).toBe("DIV");
    expect(chartDiv.style.height).toBe("400px");
    expect(chartDiv.style.width).toBe("100%");
  });

  it("renders with custom height", () => {
    const option = {
      xAxis: { type: "time" as const },
      yAxis: { type: "value" as const },
      series: [],
    };

    const { container } = render(<TimeSeriesChart option={option} height="600px" />);
    const chartDiv = container.firstChild as HTMLElement;

    expect(chartDiv.style.height).toBe("600px");
  });

  it("initializes echarts instance on mount", async () => {
    const echarts = await import("echarts/core");
    const option = {
      xAxis: { type: "time" as const },
      yAxis: { type: "value" as const },
      series: [],
    };

    render(<TimeSeriesChart option={option} />);

    expect(echarts.init).toHaveBeenCalled();
  });
});
