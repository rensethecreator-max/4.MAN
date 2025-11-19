import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshCw, Wrench, AlertTriangle, CheckCircle2, XCircle, Activity } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { DiagnosticIssue, RepairAction } from "@shared/schema";

export default function Diagnostics() {
  const { toast } = useToast();
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: issues = [], isLoading: issuesLoading } = useQuery<DiagnosticIssue[]>({
    queryKey: ["/api/diagnostics/issues"],
  });

  const { data: repairs = [], isLoading: repairsLoading } = useQuery<RepairAction[]>({
    queryKey: ["/api/diagnostics/repairs"],
  });

  const scanMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/diagnostics/scan");
      if (!response.ok) throw new Error("Scan failed");
      return response.json();
    },
    onSuccess: (data: { detected: number; issues: DiagnosticIssue[] }) => {
      toast({
        title: "Scan Complete",
        description: `Detected ${data.detected} new issues`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/diagnostics/issues"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Scan Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const repairMutation = useMutation({
    mutationFn: async (issueId: number) => {
      const response = await apiRequest("POST", `/api/diagnostics/issues/${issueId}/repair`);
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Repair Initiated",
        description: "Auto-repair actions have been triggered",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/diagnostics/issues"] });
      queryClient.invalidateQueries({ queryKey: ["/api/diagnostics/repairs"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Repair Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Filter issues
  const filteredIssues = issues.filter((issue) => {
    if (severityFilter !== "all" && issue.severity !== severityFilter) return false;
    if (statusFilter !== "all" && issue.status !== statusFilter) return false;
    return true;
  });

  // Calculate stats
  const stats = {
    total: issues.length,
    critical: issues.filter((i) => i.severity === "critical").length,
    autoRepairs: issues.filter((i) => i.autoRepairAttempted).length,
    resolved: issues.filter((i) => i.status === "resolved").length,
  };

  // Count by issue type
  const issueTypeCounts = issues.reduce((acc, issue) => {
    acc[issue.issueType] = (acc[issue.issueType] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const issueTypes = Object.entries(issueTypeCounts).map(([type, count]) => ({
    name: type,
    count,
  }));

  const getSeverityVariant = (severity: string | null) => {
    switch (severity) {
      case "critical":
        return "destructive";
      case "high":
        return "destructive";
      case "medium":
        return "default";
      case "low":
        return "secondary";
      default:
        return "outline";
    }
  };

  const getStatusVariant = (status: string | null) => {
    switch (status) {
      case "resolved":
        return "secondary";
      case "repairing":
        return "default";
      case "failed":
        return "destructive";
      case "detected":
        return "outline";
      default:
        return "outline";
    }
  };

  const isLoading = issuesLoading || repairsLoading;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Diagnostics</h1>
          <p className="text-sm text-muted-foreground">
            Monitor system issues, auto-repairs, and health status
          </p>
        </div>
        <Button
          onClick={() => scanMutation.mutate()}
          disabled={scanMutation.isPending}
          data-testid="button-run-scan"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${scanMutation.isPending ? "animate-spin" : ""}`} />
          Run Scan
        </Button>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Total Issues"
              value={stats.total}
              description="All detected issues"
              icon={AlertTriangle}
              testId="card-total-issues"
            />
            <StatsCard
              title="Critical Issues"
              value={stats.critical}
              description="Requiring immediate attention"
              icon={XCircle}
              variant={stats.critical > 0 ? "danger" : "default"}
              testId="card-critical-issues"
            />
            <StatsCard
              title="Auto-Repairs"
              value={stats.autoRepairs}
              description="Repair attempts made"
              icon={Wrench}
              testId="card-auto-repairs"
            />
            <StatsCard
              title="Resolved"
              value={stats.resolved}
              description="Successfully fixed"
              icon={CheckCircle2}
              variant="success"
              testId="card-resolved-issues"
            />
          </div>

          {/* Issue Type Breakdown */}
          {issueTypes.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Issue Types</CardTitle>
                <CardDescription>Breakdown by issue category</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {issueTypes.map((type) => (
                    <div
                      key={type.name}
                      className="flex items-center justify-between p-4 border border-border rounded-md hover-elevate"
                      data-testid={`card-issue-type-${type.name}`}
                    >
                      <span className="text-sm font-medium">{type.name.replace(/_/g, " ")}</span>
                      <Badge variant="outline" data-testid={`badge-count-${type.name}`}>
                        {type.count}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Active Issues Table */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div>
                  <CardTitle className="text-lg font-semibold">Active Issues</CardTitle>
                  <CardDescription>
                    {filteredIssues.length} of {issues.length} issues
                  </CardDescription>
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Select value={severityFilter} onValueChange={setSeverityFilter}>
                    <SelectTrigger className="w-40" data-testid="select-severity-filter">
                      <SelectValue placeholder="All Severities" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Severities</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-40" data-testid="select-status-filter">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="detected">Detected</SelectItem>
                      <SelectItem value="analyzing">Analyzing</SelectItem>
                      <SelectItem value="repairing">Repairing</SelectItem>
                      <SelectItem value="resolved">Resolved</SelectItem>
                      <SelectItem value="failed">Failed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredIssues.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Issue Type</TableHead>
                      <TableHead>Severity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>Detected</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIssues.map((issue) => (
                      <TableRow key={issue.id} data-testid={`row-issue-${issue.id}`}>
                        <TableCell className="font-medium" data-testid={`text-issue-type-${issue.id}`}>
                          {issue.issueType.replace(/_/g, " ")}
                        </TableCell>
                        <TableCell data-testid={`badge-severity-${issue.id}`}>
                          <Badge variant={getSeverityVariant(issue.severity)}>
                            {issue.severity}
                          </Badge>
                        </TableCell>
                        <TableCell data-testid={`badge-status-${issue.id}`}>
                          <Badge variant={getStatusVariant(issue.status)}>
                            {issue.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground" data-testid={`text-target-${issue.id}`}>
                          {issue.engineId ? `Engine: ${issue.engineId.slice(0, 8)}` : 
                           issue.campaignId ? `Campaign: ${issue.campaignId.slice(0, 8)}` : 
                           "-"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground" data-testid={`text-detected-${issue.id}`}>
                          {issue.detectedAt ? formatDistanceToNow(new Date(issue.detectedAt), { addSuffix: true }) : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          {issue.status === "detected" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => repairMutation.mutate(issue.id)}
                              disabled={repairMutation.isPending}
                              data-testid={`button-repair-${issue.id}`}
                            >
                              <Wrench className="h-4 w-4 mr-1" />
                              Repair
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="py-12 text-center">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    {issues.length === 0
                      ? "No issues detected. System is healthy!"
                      : "No issues match your filters."}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Repair History */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Recent Repairs</CardTitle>
              <CardDescription>Latest auto-repair actions and their status</CardDescription>
            </CardHeader>
            <CardContent>
              {repairs.length > 0 ? (
                <div className="space-y-3">
                  {repairs.map((repair) => (
                    <div
                      key={repair.id}
                      className="flex items-center justify-between gap-4 p-4 border border-border rounded-md hover-elevate"
                      data-testid={`card-repair-${repair.id}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Activity className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          <span className="font-medium text-sm" data-testid={`text-action-${repair.id}`}>
                            {repair.actionType.replace(/_/g, " ")}
                          </span>
                        </div>
                        {repair.result && (
                          <p className="text-sm text-muted-foreground truncate" data-testid={`text-result-${repair.id}`}>
                            {repair.result}
                          </p>
                        )}
                        {repair.errorMessage && (
                          <p className="text-sm text-destructive truncate" data-testid={`text-error-${repair.id}`}>
                            {repair.errorMessage}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="text-xs text-muted-foreground">
                          {repair.executedAt ? formatDistanceToNow(new Date(repair.executedAt), { addSuffix: true }) : ""}
                        </span>
                        <Badge
                          variant={repair.status === "success" ? "secondary" : repair.status === "failed" ? "destructive" : "outline"}
                          data-testid={`badge-repair-status-${repair.id}`}
                        >
                          {repair.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <Wrench className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    No repair actions yet
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function StatsCard({
  title,
  value,
  description,
  icon: Icon,
  variant = "default",
  testId,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: any;
  variant?: "default" | "success" | "warning" | "danger";
  testId: string;
}) {
  const iconColors = {
    default: "text-muted-foreground",
    success: "text-green-600 dark:text-green-400",
    warning: "text-yellow-600 dark:text-yellow-400",
    danger: "text-destructive",
  };

  return (
    <Card data-testid={testId}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className={`h-4 w-4 ${iconColors[variant]}`} />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold" data-testid={`${testId}-value`}>
          {value}
        </div>
        <p className="text-xs text-muted-foreground mt-1" data-testid={`${testId}-description`}>
          {description}
        </p>
      </CardContent>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="space-y-0 pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16 mb-2" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
