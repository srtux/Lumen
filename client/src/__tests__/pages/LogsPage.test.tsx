import { describe, it, expect, vi, type Mock } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LogsPage } from "@/pages/LogsPage";

vi.mock("@/hooks/useLogs", () => ({
  useLogs: vi.fn(),
}));

import { useLogs } from "@/hooks/useLogs";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function renderLogsPage() {
  return render(<LogsPage />, { wrapper: createWrapper() });
}

describe("LogsPage", () => {
  it("renders filter textarea with default value", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderLogsPage();

    const textarea = screen.getByPlaceholderText(
      'e.g. resource.type="gce_instance" severity="ERROR"'
    );
    expect(textarea).toBeInTheDocument();
    expect(textarea).toHaveValue('resource.type="gce_instance"');
  });

  it("renders time range select", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderLogsPage();

    // The SelectTrigger displays the current value
    expect(screen.getByText("Last 1 hour")).toBeInTheDocument();
  });

  it("renders query button", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderLogsPage();

    expect(screen.getByRole("button", { name: "Query" })).toBeInTheDocument();
  });

  it("shows 'Querying...' on button when pending", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: true,
      error: null,
    });

    renderLogsPage();

    expect(screen.getByRole("button", { name: "Querying..." })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Querying..." })).toBeDisabled();
  });

  it("shows loading skeletons when pending", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: true,
      error: null,
    });

    renderLogsPage();

    // 5 skeleton items
    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBe(5);
  });

  it("shows error message when error", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: new Error("Query failed: invalid filter"),
    });

    renderLogsPage();

    expect(screen.getByText("Query failed: invalid filter")).toBeInTheDocument();
  });

  it("shows 'no entries' message when data is empty", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: { entries: [] },
      isPending: false,
      error: null,
    });

    renderLogsPage();

    expect(
      screen.getByText("No log entries found for the given filter and time range.")
    ).toBeInTheDocument();
  });

  it("shows table with entries when data is present", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: {
        entries: [
          {
            insertId: "entry1",
            timestamp: "2024-01-01T12:00:00Z",
            severity: "ERROR",
            logName: "test-log",
            resource: { type: "gce_instance", labels: {} },
            textPayload: "Something went wrong",
          },
          {
            insertId: "entry2",
            timestamp: "2024-01-01T12:01:00Z",
            severity: "INFO",
            logName: "test-log",
            resource: { type: "gce_instance", labels: {} },
            textPayload: "All good",
          },
        ],
      },
      isPending: false,
      error: null,
    });

    renderLogsPage();

    // Table headers
    expect(screen.getByText("Timestamp")).toBeInTheDocument();
    expect(screen.getByText("Severity")).toBeInTheDocument();
    expect(screen.getByText("Message")).toBeInTheDocument();

    // Table data
    expect(screen.getByText("ERROR")).toBeInTheDocument();
    expect(screen.getByText("INFO")).toBeInTheDocument();
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("All good")).toBeInTheDocument();
  });

  it("calls mutate with correct filter when query button clicked", async () => {
    const user = userEvent.setup();
    const mutateFn = vi.fn();

    (useLogs as Mock).mockReturnValue({
      mutate: mutateFn,
      data: null,
      isPending: false,
      error: null,
    });

    renderLogsPage();

    await user.click(screen.getByRole("button", { name: "Query" }));

    expect(mutateFn).toHaveBeenCalledTimes(1);
    const callArgs = mutateFn.mock.calls[0][0];
    expect(callArgs.filter).toContain('resource.type="gce_instance"');
    expect(callArgs.filter).toContain("timestamp>=");
    expect(callArgs.filter).toContain("timestamp<=");
    expect(callArgs.pageSize).toBe(100);
    expect(callArgs.orderBy).toBe("timestamp desc");
  });

  it("renders the Logs Explorer heading", () => {
    (useLogs as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderLogsPage();

    expect(screen.getByText("Logs Explorer")).toBeInTheDocument();
  });
});
