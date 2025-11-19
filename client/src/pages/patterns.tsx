import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, TrendingUp, Activity, Clock, CheckCircle, AlertTriangle } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import type { PublishingPattern } from "@shared/schema";

export default function Patterns() {
  const [timeWindowFilter, setTimeWindowFilter] = useState<string>("all");
  const [patternTypeFilter, setPatternTypeFilter] = useState<string>("all");
  const [anomalyThreshold, setAnomalyThreshold] = useState<string>("30");
  const { toast } = useToast();

  const { data: patterns, isLoading } = useQuery<PublishingPattern[]>({
    queryKey: ["/api/patterns", timeWindowFilter, patternTypeFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (timeWindowFilter !== "all") params.append("timeWindow", timeWindowFilter);
      if (patternTypeFilter !== "all") params.append("patternType", patternTypeFilter);
      const url = `/api/patterns${params.toString() ? '?' + params.toString() : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch patterns");
      return res.json();
    },
  });

  const { data: anomalousPatterns } = useQuery<PublishingPattern[]>({
    queryKey: ["/api/analytics/anomalous-patterns", anomalyThreshold],
    queryFn: async () => {
      const url = `/api/analytics/anomalous-patterns?threshold=${anomalyThreshold}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch anomalous patterns");
      return res.json();
    },
  });

  const getPatternTypeBadge = (type: string) => {
    switch (type) {
      case "burst":
        return <Badge variant="destructive" data-testid={`badge-pattern-burst`}>Burst</Badge>;
      case "suspicious":
        return <Badge className="bg-orange-500 hover:bg-orange-600" data-testid={`badge-pattern-suspicious`}>Suspicious</Badge>;
      case "steady":
        return <Badge variant="secondary" data-testid={`badge-pattern-steady`}>Steady</Badge>;
      case "random":
        return <Badge variant="outline" data-testid={`badge-pattern-random`}>Random</Badge>;
      default:
        return <Badge variant="outline" data-testid={`badge-pattern-unknown`}>{type}</Badge>;
    }
  };

  const getAnomalyScoreBadge = (score: number) => {
    if (score >= 70) {
      return <Badge variant="destructive" data-testid={`badge-score-high`}>{score}</Badge>;
    } else if (score >= 40) {
      return <Badge className="bg-orange-500 hover:bg-orange-600" data-testid={`badge-score-medium`}>{score}</Badge>;
    } else if (score >= 20) {
      return <Badge className="bg-yellow-500 hover:bg-yellow-600" data-testid={`badge-score-low`}>{score}</Badge>;
    }
    return <Badge variant="outline" data-testid={`badge-score-safe`}>{score}</Badge>;
  };

  const getTimeWindowIcon = (window: string) => {
    switch (window) {
      case "hourly":
        return <Clock className="h-4 w-4" />;
      case "daily":
        return <Activity className="h-4 w-4" />;
      case "weekly":
        return <TrendingUp className="h-4 w-4" />;
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold mb-2">Publishing Patterns</h1>
          <p className="text-sm text-muted-foreground">
            Analyze publishing behavior and detect anomalies
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  const stats = {
    totalPatterns: patterns?.length || 0,
    anomalousCount: anomalousPatterns?.length || 0,
    burstPatterns: patterns?.filter(p => p.patternType === "burst").length || 0,
    suspiciousPatterns: patterns?.filter(p => p.patternType === "suspicious").length || 0,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold mb-2" data-testid="text-page-title">Publishing Patterns</h1>
        <p className="text-sm text-muted-foreground">
          Analyze publishing behavior and detect anomalies
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card data-testid="card-stat-total">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Patterns</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-stat-total">{stats.totalPatterns}</div>
            <p className="text-xs text-muted-foreground">Detected patterns</p>
          </CardContent>
        </Card>

        <Card data-testid="card-stat-anomalous">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Anomalous</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive" data-testid="text-stat-anomalous">{stats.anomalousCount}</div>
            <p className="text-xs text-muted-foreground">Score &gt;= {anomalyThreshold}</p>
          </CardContent>
        </Card>

        <Card data-testid="card-stat-burst">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Burst Patterns</CardTitle>
            <TrendingUp className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-stat-burst">{stats.burstPatterns}</div>
            <p className="text-xs text-muted-foreground">High-speed publishing</p>
          </CardContent>
        </Card>

        <Card data-testid="card-stat-suspicious">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Suspicious</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-stat-suspicious">{stats.suspiciousPatterns}</div>
            <p className="text-xs text-muted-foreground">Bot-like behavior</p>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-filters">
        <CardHeader>
          <CardTitle>Filters</CardTitle>
          <CardDescription>Filter patterns by time window and type</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Time Window</label>
              <Select value={timeWindowFilter} onValueChange={setTimeWindowFilter}>
                <SelectTrigger className="w-40" data-testid="select-time-window">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Windows</SelectItem>
                  <SelectItem value="hourly">Hourly</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Pattern Type</label>
              <Select value={patternTypeFilter} onValueChange={setPatternTypeFilter}>
                <SelectTrigger className="w-40" data-testid="select-pattern-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="burst">Burst</SelectItem>
                  <SelectItem value="suspicious">Suspicious</SelectItem>
                  <SelectItem value="steady">Steady</SelectItem>
                  <SelectItem value="random">Random</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Anomaly Threshold</label>
              <Select value={anomalyThreshold} onValueChange={setAnomalyThreshold}>
                <SelectTrigger className="w-40" data-testid="select-anomaly-threshold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">20+</SelectItem>
                  <SelectItem value="30">30+</SelectItem>
                  <SelectItem value="50">50+</SelectItem>
                  <SelectItem value="70">70+</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {anomalousPatterns && anomalousPatterns.length > 0 && (
        <Card data-testid="card-anomalous-patterns">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              High-Risk Patterns
            </CardTitle>
            <CardDescription>
              Patterns with anomaly score &gt;= {anomalyThreshold} requiring attention
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Engine/Campaign</TableHead>
                  <TableHead>Window</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Jobs</TableHead>
                  <TableHead>Avg Interval</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Detected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {anomalousPatterns.slice(0, 10).map((pattern) => (
                  <TableRow key={pattern.id} data-testid={`row-anomalous-pattern-${pattern.id}`}>
                    <TableCell className="font-mono text-xs">
                      {pattern.engineId ? `Engine: ${pattern.engineId.slice(0, 8)}` : `Campaign: ${pattern.campaignId?.slice(0, 8)}`}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getTimeWindowIcon(pattern.timeWindow)}
                        <span className="capitalize">{pattern.timeWindow}</span>
                      </div>
                    </TableCell>
                    <TableCell>{getPatternTypeBadge(pattern.patternType)}</TableCell>
                    <TableCell data-testid={`text-job-count-${pattern.id}`}>{pattern.jobCount}</TableCell>
                    <TableCell data-testid={`text-avg-interval-${pattern.id}`}>
                      {pattern.avgInterval ? `${pattern.avgInterval}s` : "N/A"}
                    </TableCell>
                    <TableCell>{getAnomalyScoreBadge(pattern.anomalyScore)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(pattern.detectedAt), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card data-testid="card-all-patterns">
        <CardHeader>
          <CardTitle>All Patterns</CardTitle>
          <CardDescription>
            Complete history of detected publishing patterns
          </CardDescription>
        </CardHeader>
        <CardContent>
          {patterns && patterns.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Engine/Campaign</TableHead>
                  <TableHead>Window</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Jobs</TableHead>
                  <TableHead>Avg Interval</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Detected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patterns.map((pattern) => (
                  <TableRow key={pattern.id} data-testid={`row-pattern-${pattern.id}`}>
                    <TableCell className="font-mono text-xs">
                      {pattern.engineId ? `Engine: ${pattern.engineId.slice(0, 8)}` : `Campaign: ${pattern.campaignId?.slice(0, 8)}`}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getTimeWindowIcon(pattern.timeWindow)}
                        <span className="capitalize">{pattern.timeWindow}</span>
                      </div>
                    </TableCell>
                    <TableCell>{getPatternTypeBadge(pattern.patternType)}</TableCell>
                    <TableCell data-testid={`text-job-count-${pattern.id}`}>{pattern.jobCount}</TableCell>
                    <TableCell data-testid={`text-avg-interval-${pattern.id}`}>
                      {pattern.avgInterval ? `${pattern.avgInterval}s` : "N/A"}
                    </TableCell>
                    <TableCell>{getAnomalyScoreBadge(pattern.anomalyScore)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(pattern.detectedAt), { addSuffix: true })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No patterns detected yet</p>
              <p className="text-sm">Pattern analysis will appear here as jobs are published</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
