import { describe, it, expect, vi, type Mock } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AlertsPage } from "@/pages/AlertsPage";

vi.mock("@/hooks/useAlerts", () => ({
  useAlertPolicies: vi.fn(),
  useIncidents: vi.fn(),
}));

import { useAlertPolicies, useIncidents } from "@/hooks/useAlerts";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function renderAlertsPage() {
  return render(<AlertsPage />, { wrapper: createWrapper() });
}

function mockDefaultHooks() {
  (useAlertPolicies as Mock).mockReturnValue({
    data: undefined,
    isLoading: false,
    error: null,
  });
  (useIncidents as Mock).mockReturnValue({
    data: undefined,
    isLoading: false,
    error: null,
  });
}

describe("AlertsPage", () => {
  it("renders 'Alerts' heading", () => {
    mockDefaultHooks();
    renderAlertsPage();

    expect(screen.getByText("Alerts")).toBeInTheDocument();
  });

  it("renders 'Alert Policies' heading", () => {
    mockDefaultHooks();
    renderAlertsPage();

    expect(screen.getByText("Alert Policies")).toBeInTheDocument();
  });

  it("renders 'Open Incidents' heading", () => {
    mockDefaultHooks();
    renderAlertsPage();

    expect(screen.getByText("Open Incidents")).toBeInTheDocument();
  });

  it("shows loading skeletons while policies are loading", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    });
    (useIncidents as Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: null,
    });

    renderAlertsPage();

    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("shows loading skeletons while incidents are loading", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: null,
    });
    (useIncidents as Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    });

    renderAlertsPage();

    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("shows policies table when data loaded", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: [
        {
          name: "projects/test/alertPolicies/1",
          displayName: "High CPU Alert",
          enabled: { value: true },
          conditions: [{ displayName: "CPU > 90%", name: "conditions/1" }],
          combiner: "OR",
        },
        {
          name: "projects/test/alertPolicies/2",
          displayName: "Disk Space Low",
          enabled: { value: false },
          conditions: [{ displayName: "Disk > 80%", name: "conditions/2" }],
          combiner: "OR",
        },
      ],
      isLoading: false,
      error: null,
    });
    (useIncidents as Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });

    renderAlertsPage();

    // Table headers
    expect(screen.getByText("Name")).toBeInTheDocument();
    expect(screen.getByText("Status")).toBeInTheDocument();
    expect(screen.getByText("Conditions")).toBeInTheDocument();

    // Policy data
    expect(screen.getByText("High CPU Alert")).toBeInTheDocument();
    expect(screen.getByText("Disk Space Low")).toBeInTheDocument();
    expect(screen.getByText("CPU > 90%")).toBeInTheDocument();
    expect(screen.getByText("Disk > 80%")).toBeInTheDocument();
  });

  it("shows Enabled/Disabled badges", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: [
        {
          name: "projects/test/alertPolicies/1",
          displayName: "High CPU Alert",
          enabled: { value: true },
          conditions: [{ displayName: "CPU > 90%", name: "conditions/1" }],
          combiner: "OR",
        },
        {
          name: "projects/test/alertPolicies/2",
          displayName: "Disk Space Low",
          enabled: { value: false },
          conditions: [{ displayName: "Disk > 80%", name: "conditions/2" }],
          combiner: "OR",
        },
      ],
      isLoading: false,
      error: null,
    });
    (useIncidents as Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });

    renderAlertsPage();

    expect(screen.getByText("Enabled")).toBeInTheDocument();
    expect(screen.getByText("Disabled")).toBeInTheDocument();
  });

  it("shows 'No alert policies found' when policies is empty", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });
    (useIncidents as Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });

    renderAlertsPage();

    expect(screen.getByText("No alert policies found.")).toBeInTheDocument();
  });

  it("shows incidents table when incidents data loaded", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });
    (useIncidents as Mock).mockReturnValue({
      data: [
        {
          name: "projects/test/incidents/1",
          state: "OPEN",
          startedAt: "2024-01-01T12:00:00Z",
          policyName: "projects/test/alertPolicies/1",
          summary: "CPU usage is critically high",
          resourceName: "instance-1",
        },
      ],
      isLoading: false,
      error: null,
    });

    renderAlertsPage();

    // Incidents table headers
    expect(screen.getByText("Summary")).toBeInTheDocument();
    expect(screen.getByText("State")).toBeInTheDocument();
    expect(screen.getByText("Started")).toBeInTheDocument();
    expect(screen.getByText("Resource")).toBeInTheDocument();

    // Incident data
    expect(screen.getByText("CPU usage is critically high")).toBeInTheDocument();
    expect(screen.getByText("OPEN")).toBeInTheDocument();
    expect(screen.getByText("instance-1")).toBeInTheDocument();
  });

  it("shows 'No open incidents' when incidents is empty", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });
    (useIncidents as Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });

    renderAlertsPage();

    expect(screen.getByText("No open incidents.")).toBeInTheDocument();
  });

  it("shows error for policies", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error("Failed to load policies"),
    });
    (useIncidents as Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: null,
    });

    renderAlertsPage();

    expect(screen.getByText("Failed to load policies")).toBeInTheDocument();
  });

  it("shows error for incidents", () => {
    (useAlertPolicies as Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: null,
    });
    (useIncidents as Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error("Failed to load incidents"),
    });

    renderAlertsPage();

    expect(screen.getByText("Failed to load incidents")).toBeInTheDocument();
  });
});
