/**
 * Root application component. Configures TanStack Query client with default
 * options and sets up React Router with all page routes nested under the
 * sidebar Layout component.
 */
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { LogsPage } from "@/pages/LogsPage";
import { MetricsPage } from "@/pages/MetricsPage";
import { TracesPage } from "@/pages/TracesPage";
import { AlertsPage } from "@/pages/AlertsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/logs" replace /> },
      { path: "logs", element: <LogsPage /> },
      { path: "metrics", element: <MetricsPage /> },
      { path: "traces", element: <TracesPage /> },
      { path: "alerts", element: <AlertsPage /> },
    ],
  },
]);

/**
 * Top-level App component providing QueryClientProvider and RouterProvider
 * context to the entire application tree.
 */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
