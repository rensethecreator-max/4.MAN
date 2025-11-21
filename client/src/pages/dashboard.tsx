import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, CheckCircle2, AlertCircle, TrendingUp, Link, CheckCircle } from "lucide-react";
import type { DashboardStats, PublishJob } from "@shared/schema";
import OnboardingChecklist from "@/components/onboarding-checklist";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
  });

  const { data: recentJobs, isLoading: jobsLoading } = useQuery<PublishJob[]>({
    queryKey: ["/api/publish-jobs/recent"],
  });

  const statCards = [
    {
      title: "Posts Today",
      value: stats?.postsToday ?? 0,
      icon: TrendingUp,
      color: "text-chart-1",
    },
    {
      title: "Active Engines",
      value: stats?.activeEngines ?? 0,
      icon: CheckCircle2,
      color: "text-status-online",
    },
    {
      title: "Error Rate",
      value: stats ? `${stats.errorRate.toFixed(1)}%` : "0%",
      icon: AlertCircle,
      color: "text-status-away",
    },
    {
      title: "Active Campaigns",
      value: stats?.activeCampaigns ?? 0,
      icon: Activity,
      color: "text-chart-2",
    },
    {
      title: "URLs Indexed Today",
      value: stats?.urlsIndexedToday ?? 0,
      icon: Link,
      color: "text-chart-3",
    },
    {
      title: "Indexing Success Rate",
      value: stats?.indexingSuccessRate != null ? `${stats.indexingSuccessRate.toFixed(1)}%` : "0%",
      icon: CheckCircle,
      color: "text-status-online",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Monitor your publishing network at a glance
        </p>
      </div>

      {/* Onboarding Checklist */}
      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-1">
          <OnboardingChecklist compact />
        </div>
        <div className="md:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                Use the checklist to set up your publishers, or jump straight to:
              </p>
              <div className="grid grid-cols-2 gap-2">
                <a href="/engines" className="text-sm text-primary hover:underline">→ Add Engines</a>
                <a href="/domains" className="text-sm text-primary hover:underline">→ Manage Domains</a>
                <a href="/campaigns" className="text-sm text-primary hover:underline">→ Create Campaign</a>
                <a href="/fleet-health" className="text-sm text-primary hover:underline">→ View Fleet Health</a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat) => (
          <Card key={stat.title} data-testid={`card-stat-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <div className="text-3xl font-bold" data-testid={`text-stat-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
                  {stat.value}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {jobsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-10 w-10 rounded" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : recentJobs && recentJobs.length > 0 ? (
            <div className="space-y-3">
              {recentJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center gap-4 p-3 rounded-md hover-elevate"
                  data-testid={`job-${job.id}`}
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded ${
                      job.status === "success"
                        ? "bg-status-online/10"
                        : job.status === "failed"
                        ? "bg-status-busy/10"
                        : job.status === "processing"
                        ? "bg-status-away/10"
                        : "bg-muted"
                    }`}
                  >
                    <Activity className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      Job {job.id.slice(0, 8)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {job.status} • {new Date(job.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
                        job.status === "success"
                          ? "bg-status-online/10 text-status-online"
                          : job.status === "failed"
                          ? "bg-status-busy/10 text-status-busy"
                          : job.status === "processing"
                          ? "bg-status-away/10 text-status-away"
                          : "bg-muted text-muted-foreground"
                      }`}
                      data-testid={`badge-status-${job.status}`}
                    >
                      {job.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No recent activity</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
