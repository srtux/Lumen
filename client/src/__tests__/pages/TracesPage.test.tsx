import { describe, it, expect, vi, type Mock } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TracesPage } from "@/pages/TracesPage";

vi.mock("@/hooks/useTraces", () => ({
  useTraceList: vi.fn(),
  useTraceDetail: vi.fn(),
}));

import { useTraceList, useTraceDetail } from "@/hooks/useTraces";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function renderTracesPage() {
  return render(<TracesPage />, { wrapper: createWrapper() });
}

function mockDefaultHooks() {
  (useTraceList as Mock).mockReturnValue({
    mutate: vi.fn(),
    data: null,
    isPending: false,
    error: null,
  });
  (useTraceDetail as Mock).mockReturnValue({
    mutate: vi.fn(),
    data: null,
    isPending: false,
    error: null,
  });
}

describe("TracesPage", () => {
  it("renders the Traces Explorer heading", () => {
    mockDefaultHooks();
    renderTracesPage();

    expect(screen.getByText("Traces Explorer")).toBeInTheDocument();
  });

  it("renders filter input", () => {
    mockDefaultHooks();
    renderTracesPage();

    expect(screen.getByPlaceholderText("Filter (optional)")).toBeInTheDocument();
  });

  it("renders time range select and search button", () => {
    mockDefaultHooks();
    renderTracesPage();

    expect(screen.getByText("Last 1 hour")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
  });

  it("shows loading skeletons when pending", () => {
    (useTraceList as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: true,
      error: null,
    });
    (useTraceDetail as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderTracesPage();

    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBe(5);

    expect(screen.getByRole("button", { name: "Searching..." })).toBeDisabled();
  });

  it("shows error message when trace list has error", () => {
    (useTraceList as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: new Error("Trace search failed"),
    });
    (useTraceDetail as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderTracesPage();

    expect(screen.getByText("Trace search failed")).toBeInTheDocument();
  });

  it("shows 'no traces' when data is empty", () => {
    (useTraceList as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: { traces: [] },
      isPending: false,
      error: null,
    });
    (useTraceDetail as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderTracesPage();

    expect(
      screen.getByText("No traces found for the given filter and time range.")
    ).toBeInTheDocument();
  });

  it("shows trace table when data is present", () => {
    (useTraceList as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: {
        traces: [
          {
            traceId: "abcdef123456789012345678",
            rootSpanName: "GET /api/test",
            durationMs: 150,
            startTime: "2024-01-01T12:00:00Z",
            spanCount: 5,
          },
        ],
      },
      isPending: false,
      error: null,
    });
    (useTraceDetail as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderTracesPage();

    // Table headers
    expect(screen.getByText("Trace ID")).toBeInTheDocument();
    expect(screen.getByText("Root Span")).toBeInTheDocument();
    expect(screen.getByText("Duration")).toBeInTheDocument();
    expect(screen.getByText("Start Time")).toBeInTheDocument();
    expect(screen.getByText("Spans")).toBeInTheDocument();

    // Table data
    expect(screen.getByText("abcdef123456...")).toBeInTheDocument();
    expect(screen.getByText("GET /api/test")).toBeInTheDocument();
    expect(screen.getByText("150ms")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("calls traceList.mutate with correct params when search button clicked", async () => {
    const user = userEvent.setup();
    const mutateFn = vi.fn();

    (useTraceList as Mock).mockReturnValue({
      mutate: mutateFn,
      data: null,
      isPending: false,
      error: null,
    });
    (useTraceDetail as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: null,
      isPending: false,
      error: null,
    });

    renderTracesPage();

    // Type a filter
    const input = screen.getByPlaceholderText("Filter (optional)");
    await user.type(input, "span:myspan");

    await user.click(screen.getByRole("button", { name: "Search" }));

    expect(mutateFn).toHaveBeenCalledTimes(1);
    const callArgs = mutateFn.mock.calls[0][0];
    expect(callArgs.filter).toBe("span:myspan");
    expect(callArgs.startTime).toBeDefined();
    expect(callArgs.endTime).toBeDefined();
  });

  it("calls traceDetail.mutate when a trace row is clicked", async () => {
    const user = userEvent.setup();
    const detailMutateFn = vi.fn();

    (useTraceList as Mock).mockReturnValue({
      mutate: vi.fn(),
      data: {
        traces: [
          {
            traceId: "abcdef123456789012345678",
            rootSpanName: "GET /api/test",
            durationMs: 150,
            startTime: "2024-01-01T12:00:00Z",
            spanCount: 5,
          },
        ],
      },
      isPending: false,
      error: null,
    });
    (useTraceDetail as Mock).mockReturnValue({
      mutate: detailMutateFn,
      data: null,
      isPending: false,
      error: null,
    });

    renderTracesPage();

    // Click on the trace row
    const traceRow = screen.getByText("GET /api/test").closest("tr");
    await user.click(traceRow!);

    expect(detailMutateFn).toHaveBeenCalledWith("abcdef123456789012345678");
  });
});
