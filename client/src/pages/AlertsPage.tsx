import { useAlertPolicies, useIncidents } from "@/hooks/useAlerts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

export function AlertsPage() {
  const { data: policies, isLoading: loadingPolicies, error: policiesError } = useAlertPolicies();
  const { data: incidents, isLoading: loadingIncidents, error: incidentsError } = useIncidents();

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold">Alerts</h2>

      {/* Alert Policies */}
      <div className="space-y-3">
        <h3 className="text-lg font-medium">Alert Policies</h3>

        {loadingPolicies && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        )}

        {policiesError && (
          <Card className="p-4 border-critical/50">
            <p className="text-critical text-sm">{policiesError.message}</p>
          </Card>
        )}

        {policies && policies.length === 0 && (
          <p className="text-muted-foreground text-sm">No alert policies found.</p>
        )}

        {policies && policies.length > 0 && (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead>Conditions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {policies.map((policy) => (
                  <TableRow key={policy.name}>
                    <TableCell className="font-medium text-sm">{policy.displayName}</TableCell>
                    <TableCell>
                      {policy.enabled.value ? (
                        <Badge className="bg-healthy/20 text-healthy border-healthy/30">
                          Enabled
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Disabled</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {policy.conditions.map((c) => c.displayName).join(", ")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Incidents */}
      <div className="space-y-3">
        <h3 className="text-lg font-medium">Open Incidents</h3>

        {loadingIncidents && (
          <div className="space-y-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        )}

        {incidentsError && (
          <Card className="p-4 border-critical/50">
            <p className="text-critical text-sm">{incidentsError.message}</p>
          </Card>
        )}

        {incidents && incidents.length === 0 && (
          <p className="text-muted-foreground text-sm">No open incidents.</p>
        )}

        {incidents && incidents.length > 0 && (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Summary</TableHead>
                  <TableHead className="w-24">State</TableHead>
                  <TableHead className="w-44">Started</TableHead>
                  <TableHead>Resource</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {incidents.map((incident) => (
                  <TableRow key={incident.name}>
                    <TableCell className="text-sm">{incident.summary ?? incident.name}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          incident.state === "OPEN"
                            ? "bg-critical/20 text-critical border-critical/30"
                            : "bg-healthy/20 text-healthy border-healthy/30"
                        }
                      >
                        {incident.state}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {new Date(incident.startedAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {incident.resourceName ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
