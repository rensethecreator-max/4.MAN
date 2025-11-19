import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Rss, Search, Filter, CheckCircle2, XCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { RssPing } from "@shared/schema";

const serviceConfig = {
  pingomatic: { label: "Pingomatic", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  google: { label: "Google", color: "bg-green-500/10 text-green-600 dark:text-green-400" },
  bing: { label: "Bing", color: "bg-orange-500/10 text-orange-600 dark:text-orange-400" },
  feedburner: { label: "Feedburner", color: "bg-purple-500/10 text-purple-600 dark:text-purple-400" },
};

export default function RssPings() {
  const [searchQuery, setSearchQuery] = useState("");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  
  const { data: pings, isLoading } = useQuery<RssPing[]>({
    queryKey: ["/api/rss-pings", { limit: 200 }],
  });

  // Calculate stats
  const stats = pings ? {
    total: pings.length,
    successful: pings.filter(p => p.status === 'success').length,
    failed: pings.filter(p => p.status === 'failed').length,
    byService: pings.reduce((acc, ping) => {
      if (!acc[ping.service]) {
        acc[ping.service] = { total: 0, success: 0 };
      }
      acc[ping.service].total++;
      if (ping.status === 'success') {
        acc[ping.service].success++;
      }
      return acc;
    }, {} as Record<string, { total: number; success: number }>),
  } : null;

  const filteredPings = pings?.filter(ping => {
    const matchesSearch = ping.feedUrl.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         ping.service.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesService = serviceFilter === "all" || ping.service === serviceFilter;
    const matchesStatus = statusFilter === "all" || ping.status === statusFilter;
    return matchesSearch && matchesService && matchesStatus;
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">RSS Pings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Monitor RSS aggregator ping submissions and success rates
        </p>
      </div>

      {stats && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Pings</CardTitle>
              <Rss className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.total}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-status-online" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">
                {stats.total > 0 ? Math.round((stats.successful / stats.total) * 100) : 0}%
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {stats.successful} / {stats.total} successful
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Services Pinged</CardTitle>
              <Rss className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{Object.keys(stats.byService).length}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {Object.keys(stats.byService).join(", ")}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Failed Pings</CardTitle>
              <XCircle className="h-4 w-4 text-status-busy" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stats.failed}</div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <CardTitle className="text-lg font-semibold">Ping History</CardTitle>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search pings..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-pings"
                />
              </div>
              <Select value={serviceFilter} onValueChange={setServiceFilter}>
                <SelectTrigger className="w-full sm:w-40" data-testid="select-filter-service">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by service" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Services</SelectItem>
                  <SelectItem value="pingomatic">Pingomatic</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                  <SelectItem value="bing">Bing</SelectItem>
                  <SelectItem value="feedburner">Feedburner</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40" data-testid="select-filter-status">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex items-center gap-4 p-3">
                  <Skeleton className="h-8 w-8" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-full max-w-lg" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredPings && filteredPings.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Feed URL</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Pinged At</TableHead>
                  <TableHead>Error</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPings.map((ping) => {
                  const service = serviceConfig[ping.service as keyof typeof serviceConfig] || {
                    label: ping.service,
                    color: "bg-muted text-muted-foreground",
                  };
                  
                  return (
                    <TableRow key={ping.id} data-testid={`row-ping-${ping.id}`}>
                      <TableCell>
                        <Badge className={service.color} data-testid={`badge-service-${ping.id}`}>
                          {service.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <p className="text-sm font-mono truncate" title={ping.feedUrl}>
                          {ping.feedUrl}
                        </p>
                      </TableCell>
                      <TableCell>
                        {ping.status === 'success' ? (
                          <Badge className="bg-status-online/10 text-status-online" data-testid={`badge-status-${ping.id}`}>
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Success
                          </Badge>
                        ) : (
                          <Badge className="bg-status-busy/10 text-status-busy" data-testid={`badge-status-${ping.id}`}>
                            <XCircle className="h-3 w-3 mr-1" />
                            Failed
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(ping.pingedAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="max-w-xs">
                        {ping.errorMessage ? (
                          <p className="text-xs text-status-busy truncate" title={ping.errorMessage}>
                            {ping.errorMessage}
                          </p>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16">
              <Rss className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                {searchQuery || serviceFilter !== "all" || statusFilter !== "all"
                  ? "No matching pings"
                  : "No RSS pings yet"}
              </h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                {searchQuery || serviceFilter !== "all" || statusFilter !== "all"
                  ? "Try adjusting your filters"
                  : "RSS pings will appear here after successful content publishes."}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {stats && stats.byService && Object.keys(stats.byService).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Success Rate by Service</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(stats.byService).map(([service, data]) => {
                const config = serviceConfig[service as keyof typeof serviceConfig] || {
                  label: service,
                  color: "bg-muted text-muted-foreground",
                };
                const rate = data.total > 0 ? Math.round((data.success / data.total) * 100) : 0;
                
                return (
                  <div key={service} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Badge className={config.color}>{config.label}</Badge>
                        <span className="text-sm text-muted-foreground">
                          {data.success} / {data.total} successful
                        </span>
                      </div>
                      <span className="text-sm font-semibold">{rate}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-status-online h-2 rounded-full transition-all"
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
