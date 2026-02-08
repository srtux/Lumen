import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Layout } from "@/components/Layout";

function renderLayout(initialRoute = "/logs") {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <Layout />
    </MemoryRouter>
  );
}

describe("Layout", () => {
  it("renders the Lumen title", () => {
    renderLayout();
    expect(screen.getByText("Lumen")).toBeInTheDocument();
  });

  it("renders the GCP Observability subtitle", () => {
    renderLayout();
    expect(screen.getByText("GCP Observability")).toBeInTheDocument();
  });

  it("renders 4 navigation links", () => {
    renderLayout();
    expect(screen.getByText("Logs")).toBeInTheDocument();
    expect(screen.getByText("Metrics")).toBeInTheDocument();
    expect(screen.getByText("Traces")).toBeInTheDocument();
    expect(screen.getByText("Alerts")).toBeInTheDocument();
  });

  it("renders navigation links as anchor elements with correct hrefs", () => {
    renderLayout();

    const logsLink = screen.getByText("Logs").closest("a");
    expect(logsLink).toHaveAttribute("href", "/logs");

    const metricsLink = screen.getByText("Metrics").closest("a");
    expect(metricsLink).toHaveAttribute("href", "/metrics");

    const tracesLink = screen.getByText("Traces").closest("a");
    expect(tracesLink).toHaveAttribute("href", "/traces");

    const alertsLink = screen.getByText("Alerts").closest("a");
    expect(alertsLink).toHaveAttribute("href", "/alerts");
  });

  it("highlights active navigation link", () => {
    renderLayout("/logs");

    const logsLink = screen.getByText("Logs").closest("a");
    expect(logsLink?.className).toContain("bg-accent");

    const metricsLink = screen.getByText("Metrics").closest("a");
    expect(metricsLink?.className).not.toContain("bg-accent ");
  });
});
