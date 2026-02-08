/**
 * Application shell layout component. Renders the sidebar navigation with
 * links to Logs, Metrics, Traces, and Alerts pages alongside a main content
 * area that displays the active route via React Router's Outlet.
 */
import { Outlet } from "react-router-dom";
import { NavLink } from "react-router-dom";
import { ScrollText, BarChart3, Route, Bell } from "lucide-react";

const navItems = [
  { to: "/logs", label: "Logs", icon: ScrollText },
  { to: "/metrics", label: "Metrics", icon: BarChart3 },
  { to: "/traces", label: "Traces", icon: Route },
  { to: "/alerts", label: "Alerts", icon: Bell },
];

/**
 * Root layout component with a fixed sidebar and scrollable main content area.
 * Used as the top-level route element wrapping all page routes.
 */
export function Layout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="w-56 border-r border-border bg-card flex flex-col">
        <div className="p-4 border-b border-border">
          <h1 className="text-lg font-semibold tracking-tight">Lumen</h1>
          <p className="text-xs text-muted-foreground">GCP Observability</p>
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground"
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1 overflow-auto p-6">
        <Outlet />
      </main>
    </div>
  );
}
