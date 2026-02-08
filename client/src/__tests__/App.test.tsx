import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

// Mock all page components to simplify testing
vi.mock("@/pages/LogsPage", () => ({
  LogsPage: () => <div data-testid="logs-page">Logs Page</div>,
}));
vi.mock("@/pages/MetricsPage", () => ({
  MetricsPage: () => <div data-testid="metrics-page">Metrics Page</div>,
}));
vi.mock("@/pages/TracesPage", () => ({
  TracesPage: () => <div data-testid="traces-page">Traces Page</div>,
}));
vi.mock("@/pages/AlertsPage", () => ({
  AlertsPage: () => <div data-testid="alerts-page">Alerts Page</div>,
}));

import App from "@/App";

describe("App", () => {
  it("renders without crashing", async () => {
    render(<App />);

    // Should render something - either a page or navigation
    await waitFor(() => {
      expect(document.body.querySelector("div")).not.toBeNull();
    });
  });

  it("default route redirects to /logs and shows LogsPage", async () => {
    // createBrowserRouter uses the current URL. We set it to "/"
    window.history.pushState({}, "", "/");

    render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId("logs-page")).toBeInTheDocument();
    });
  });

  it("renders the Layout with navigation", async () => {
    window.history.pushState({}, "", "/logs");

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("Lumen")).toBeInTheDocument();
    });

    // Nav items should be visible
    expect(screen.getByText("Logs")).toBeInTheDocument();
    expect(screen.getByText("Metrics")).toBeInTheDocument();
    expect(screen.getByText("Traces")).toBeInTheDocument();
    expect(screen.getByText("Alerts")).toBeInTheDocument();
  });
});
