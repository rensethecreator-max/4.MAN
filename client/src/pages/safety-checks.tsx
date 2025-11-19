import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Shield, AlertTriangle, CheckCircle, XCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SafetyCheck } from "@shared/schema";

export default function SafetyChecks() {
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [passedFilter, setPassedFilter] = useState<string>("all");

  const { data: safetyChecks, isLoading } = useQuery<SafetyCheck[]>({
    queryKey: ["/api/safety-checks", { 
      severity: severityFilter !== "all" ? severityFilter : undefined,
      checkType: typeFilter !== "all" ? typeFilter : undefined,
      passed: passedFilter === "passed" ? true : passedFilter === "failed" ? false : undefined,
    }],
  });

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'destructive';
      case 'medium':
        return 'default';
      case 'low':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'high':
        return <AlertTriangle className="h-4 w-4 text-destructive" />;
      case 'medium':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'low':
        return <Shield className="h-4 w-4 text-muted-foreground" />;
      default:
        return <Shield className="h-4 w-4" />;
    }
  };

  const filteredChecks = safetyChecks?.filter(check => {
    if (severityFilter !== "all" && check.severity !== severityFilter) return false;
    if (typeFilter !== "all" && check.checkType !== typeFilter) return false;
    if (passedFilter === "passed" && !check.passed) return false;
    if (passedFilter === "failed" && check.passed) return false;
    return true;
  });

  const uniqueTypes = Array.from(new Set(safetyChecks?.map(c => c.checkType) || []));

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Safety Checks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Review content safety validation results and security warnings
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <CardTitle className="text-lg font-semibold">Check History</CardTitle>
            <div className="flex gap-2">
              <Select value={severityFilter} onValueChange={setSeverityFilter}>
                <SelectTrigger className="w-32" data-testid="select-severity">
                  <SelectValue placeholder="Severity" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Severity</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>

              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-40" data-testid="select-type">
                  <SelectValue placeholder="Check Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {uniqueTypes.map(type => (
                    <SelectItem key={type} value={type}>
                      {type.replace(/_/g, ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={passedFilter} onValueChange={setPassedFilter}>
                <SelectTrigger className="w-32" data-testid="select-status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="passed">Passed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4 p-3">
                  <Skeleton className="h-10 w-10" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-96" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredChecks && filteredChecks.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Checked At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredChecks.map((check) => {
                  let details;
                  try {
                    details = check.details ? JSON.parse(check.details) : {};
                  } catch {
                    details = { raw: check.details };
                  }

                  return (
                    <TableRow key={check.id} data-testid={`row-check-${check.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {check.passed ? (
                            <CheckCircle className="h-5 w-5 text-green-500" data-testid="icon-passed" />
                          ) : (
                            <XCircle className="h-5 w-5 text-destructive" data-testid="icon-failed" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getSeverityIcon(check.severity)}
                          <span className="text-sm font-mono">{check.checkType}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getSeverityColor(check.severity) as any} data-testid={`badge-severity-${check.severity}`}>
                          {check.severity.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-md">
                        <div className="space-y-1">
                          <p className="text-sm">{details.message || 'No message'}</p>
                          {details && Object.keys(details).filter(k => k !== 'message').length > 0 && (
                            <details className="text-xs text-muted-foreground">
                              <summary className="cursor-pointer hover:text-foreground">View details</summary>
                              <pre className="mt-2 p-2 bg-muted rounded whitespace-pre-wrap">
                                {JSON.stringify(Object.fromEntries(
                                  Object.entries(details).filter(([k]) => k !== 'message')
                                ), null, 2)}
                              </pre>
                            </details>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(check.checkedAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16">
              <Shield className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No safety checks found</h3>
              <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
                {severityFilter !== "all" || typeFilter !== "all" || passedFilter !== "all"
                  ? "Try adjusting your filters to see more results"
                  : "Run safety checks on your content to see validation results here"}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
