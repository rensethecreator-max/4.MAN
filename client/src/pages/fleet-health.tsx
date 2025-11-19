import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Activity, AlertTriangle, CheckCircle2, TrendingUp, XCircle } from "lucide-react";
import type { FleetHealthMetrics } from "@shared/schema";

export default function FleetHealth() {
  const { data: metrics, isLoading, error } = useQuery<FleetHealthMetrics>({
    queryKey: ["/api/analytics/fleet-health"],
  });

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Fleet Health</h1>
          <p className="text-sm text-muted-foreground">Monitor the health and performance of your engine fleet</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">Error Loading Metrics</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Failed to load fleet health metrics. Please try again.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold" data-testid="text-page-title">Fleet Health</h1>
        <p className="text-sm text-muted-foreground">Monitor the health and performance of your engine fleet</p>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : metrics ? (
        <>
          {/* Stats Cards */}
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Total Engines"
              value={metrics.totalEngines.active + metrics.totalEngines.paused + metrics.totalEngines.disabled}
              description={`${metrics.totalEngines.active} active, ${metrics.totalEngines.paused} paused`}
              icon={Activity}
              testId="card-total-engines"
            />
            <StatsCard
              title="Today's Publishes"
              value={metrics.todayStats.totalPublishes}
              description={`${metrics.todayStats.successful} successful, ${metrics.todayStats.failed} failed`}
              icon={TrendingUp}
              testId="card-today-publishes"
            />
            <StatsCard
              title="Success Rate"
              value={`${metrics.todayStats.successRate.toFixed(1)}%`}
              description="Last 24 hours"
              icon={CheckCircle2}
              variant={metrics.todayStats.successRate >= 90 ? "success" : metrics.todayStats.successRate >= 70 ? "warning" : "danger"}
              testId="card-success-rate"
            />
            <StatsCard
              title="Health Alerts"
              value={metrics.engineHealth.approachingLimits.length + metrics.engineHealth.recentFailures.length}
              description={`${metrics.engineHealth.approachingLimits.length} near limits, ${metrics.engineHealth.recentFailures.length} with errors`}
              icon={AlertTriangle}
              variant={metrics.engineHealth.approachingLimits.length + metrics.engineHealth.recentFailures.length > 0 ? "warning" : "success"}
              testId="card-health-alerts"
            />
          </div>

          {/* Platform Performance Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-semibold">Performance by Platform</CardTitle>
              <CardDescription>Success rate comparison across different publishing platforms</CardDescription>
            </CardHeader>
            <CardContent>
              <PlatformPerformanceChart data={metrics.performanceByPlatform} />
            </CardContent>
          </Card>

          {/* Tables Grid */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Top Performers */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Top Performers</CardTitle>
                <CardDescription>Engines with highest success rates (min. 10 jobs)</CardDescription>
              </CardHeader>
              <CardContent>
                {metrics.topPerformers.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Engine</TableHead>
                        <TableHead>Platform</TableHead>
                        <TableHead className="text-right">Jobs</TableHead>
                        <TableHead className="text-right">Success Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {metrics.topPerformers.map((engine) => (
                        <TableRow key={engine.id} data-testid={`row-top-performer-${engine.id}`}>
                          <TableCell className="font-medium" data-testid={`text-engine-name-${engine.id}`}>
                            {engine.name}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" data-testid={`badge-platform-${engine.id}`}>
                              {engine.platform}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-sm text-muted-foreground" data-testid={`text-jobs-${engine.id}`}>
                            {engine.totalJobs}
                          </TableCell>
                          <TableCell className="text-right" data-testid={`text-success-rate-${engine.id}`}>
                            <span className="text-sm font-medium text-green-600 dark:text-green-400">
                              {engine.successRate.toFixed(1)}%
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    No engines with sufficient activity yet
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Problem Engines */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Problem Engines</CardTitle>
                <CardDescription>Engines requiring attention due to low success rates or failures</CardDescription>
              </CardHeader>
              <CardContent>
                {metrics.problemEngines.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Engine</TableHead>
                        <TableHead>Platform</TableHead>
                        <TableHead className="text-right">Failures</TableHead>
                        <TableHead className="text-right">Success Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {metrics.problemEngines.map((engine) => (
                        <TableRow key={engine.id} data-testid={`row-problem-engine-${engine.id}`}>
                          <TableCell className="font-medium" data-testid={`text-problem-name-${engine.id}`}>
                            {engine.name}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" data-testid={`badge-problem-platform-${engine.id}`}>
                              {engine.platform}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right" data-testid={`text-failures-${engine.id}`}>
                            <span className="text-sm text-destructive">
                              {engine.recentFailures}
                            </span>
                          </TableCell>
                          <TableCell className="text-right" data-testid={`text-problem-rate-${engine.id}`}>
                            <span className={`text-sm font-medium ${
                              engine.successRate >= 80 ? "text-yellow-600 dark:text-yellow-400" : "text-destructive"
                            }`}>
                              {engine.successRate.toFixed(1)}%
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">
                    All engines operating normally
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Engines Approaching Limits */}
          {metrics.engineHealth.approachingLimits.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-600" />
                  Engines Approaching Daily Limits
                </CardTitle>
                <CardDescription>Engines using more than 80% of their daily posting quota</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Engine Name</TableHead>
                      <TableHead className="text-right">Current Usage</TableHead>
                      <TableHead className="text-right">Daily Limit</TableHead>
                      <TableHead className="text-right">Usage %</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {metrics.engineHealth.approachingLimits.map((engine) => (
                      <TableRow key={engine.engineId} data-testid={`row-limit-${engine.engineId}`}>
                        <TableCell className="font-medium" data-testid={`text-limit-name-${engine.engineId}`}>
                          {engine.name}
                        </TableCell>
                        <TableCell className="text-right text-sm" data-testid={`text-usage-${engine.engineId}`}>
                          {engine.usage}
                        </TableCell>
                        <TableCell className="text-right text-sm text-muted-foreground" data-testid={`text-limit-${engine.engineId}`}>
                          {engine.limit}
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-usage-percent-${engine.engineId}`}>
                          <Badge variant={engine.usagePercent >= 95 ? "destructive" : "default"}>
                            {engine.usagePercent.toFixed(0)}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {/* Engines with Recent Failures */}
          {metrics.engineHealth.recentFailures.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <XCircle className="h-5 w-5 text-destructive" />
                  Engines with Recent Failures
                </CardTitle>
                <CardDescription>Engines with more than 5 recent errors</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Engine Name</TableHead>
                      <TableHead className="text-right">Error Count</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {metrics.engineHealth.recentFailures.map((engine) => (
                      <TableRow key={engine.engineId} data-testid={`row-failure-${engine.engineId}`}>
                        <TableCell className="font-medium" data-testid={`text-failure-name-${engine.engineId}`}>
                          {engine.name}
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-failure-count-${engine.engineId}`}>
                          <span className="text-sm font-medium text-destructive">
                            {engine.failureCount}
                          </span>
                        </TableCell>
                        <TableCell className="text-right" data-testid={`badge-failure-status-${engine.engineId}`}>
                          <Badge variant="destructive">
                            Needs Attention
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      ) : null}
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
        <div className="text-3xl font-bold" data-testid={`${testId}-value`}>{value}</div>
        <p className="text-xs text-muted-foreground mt-1" data-testid={`${testId}-description`}>
          {description}
        </p>
      </CardContent>
    </Card>
  );
}

function PlatformPerformanceChart({ data }: { data: Record<string, { total: number; success: number; rate: number }> }) {
  const chartData = Object.entries(data).map(([platform, stats]) => ({
    platform,
    rate: stats.rate,
    total: stats.total,
  }));

  if (chartData.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center">
        <p className="text-sm text-muted-foreground">No platform data available yet</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
        <XAxis 
          dataKey="platform" 
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
          axisLine={{ stroke: "hsl(var(--border))" }}
        />
        <YAxis 
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
          axisLine={{ stroke: "hsl(var(--border))" }}
          domain={[0, 100]}
        />
        <Tooltip 
          contentStyle={{
            backgroundColor: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "6px",
            fontSize: "12px",
          }}
          formatter={(value: number, name: string) => {
            if (name === "rate") return [`${value.toFixed(1)}%`, "Success Rate"];
            return [value, name];
          }}
        />
        <Bar dataKey="rate" radius={[4, 4, 0, 0]}>
          {chartData.map((entry, index) => (
            <Cell 
              key={`cell-${index}`} 
              fill={entry.rate >= 90 ? "hsl(142 76% 36%)" : entry.rate >= 70 ? "hsl(38 92% 50%)" : "hsl(var(--destructive))"} 
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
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
          <Skeleton className="h-64 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
