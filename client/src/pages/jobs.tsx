import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Activity, Search, Filter, ExternalLink, AlertCircle, CheckCircle2, Clock, Loader2, Rss } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { PublishJob, Engine, ContentItem, RssPing } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";

const statusConfig = {
  queued: { icon: Clock, color: "bg-muted text-muted-foreground", label: "Queued" },
  processing: { icon: Loader2, color: "bg-status-away/10 text-status-away", label: "Processing" },
  success: { icon: CheckCircle2, color: "bg-status-online/10 text-status-online", label: "Success" },
  failed: { icon: AlertCircle, color: "bg-status-busy/10 text-status-busy", label: "Failed" },
};

function RssPingStatus({ jobId }: { jobId: string }) {
  const { data: pings, isLoading } = useQuery<RssPing[]>({
    queryKey: ["/api/publish-jobs", jobId, "rss-pings"],
    queryFn: async () => {
      const response = await fetch(`/api/publish-jobs/${jobId}/rss-pings`);
      if (!response.ok) throw new Error("Failed to fetch RSS pings");
      return response.json();
    },
  });

  if (isLoading) {
    return <Skeleton className="h-6 w-16" />;
  }

  if (!pings || pings.length === 0) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }

  const successful = pings.filter(p => p.status === 'success').length;
  const total = pings.length;

  return (
    <div className="flex items-center gap-2">
      <Badge 
        className={successful === total ? "bg-status-online/10 text-status-online" : "bg-status-away/10 text-status-away"}
        data-testid={`badge-rss-pings-${jobId}`}
      >
        <Rss className="h-3 w-3 mr-1" />
        {successful}/{total}
      </Badge>
    </div>
  );
}

export default function Jobs() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const { toast } = useToast();
  
  const { data: jobs, isLoading: jobsLoading } = useQuery<PublishJob[]>({
    queryKey: ["/api/publish-jobs"],
  });

  const { data: engines } = useQuery<Engine[]>({
    queryKey: ["/api/engines"],
  });

  const { data: contentItems } = useQuery<ContentItem[]>({
    queryKey: ["/api/content-items"],
  });

  // Ping RSS mutation
  const pingRssMutation = useMutation({
    mutationFn: async (jobId: string) => {
      return await apiRequest(`/api/publish-jobs/${jobId}/ping-rss`, {
        method: "POST",
        body: JSON.stringify({}),
        headers: { "Content-Type": "application/json" },
      });
    },
    onSuccess: (data, jobId) => {
      toast({
        title: "RSS ping successful",
        description: `Pinged ${data.results?.length || 0} RSS services`,
      });
      // Invalidate RSS pings query
      queryClient.invalidateQueries({ queryKey: ["/api/publish-jobs", jobId, "rss-pings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/rss-pings"] });
    },
    onError: (error: any) => {
      toast({
        title: "RSS ping failed",
        description: error.message || "Failed to ping RSS services",
        variant: "destructive",
      });
    },
  });

  const getEngineForJob = (engineId: string | null) => {
    if (!engineId || !engines) return null;
    return engines.find(e => e.id === engineId);
  };

  const getContentForJob = (contentId: string) => {
    if (!contentItems) return null;
    return contentItems.find(c => c.id === contentId);
  };

  const filteredJobs = jobs?.filter(job => {
    const matchesSearch = job.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         job.publishedUrl?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || job.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Jobs</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Monitor publishing jobs and track content distribution
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <CardTitle className="text-lg font-semibold">All Publish Jobs</CardTitle>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search jobs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-jobs"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40" data-testid="select-filter-status">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="queued">Queued</SelectItem>
                  <SelectItem value="processing">Processing</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {jobsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="flex items-center gap-4 p-3">
                  <Skeleton className="h-8 w-8" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-full max-w-lg" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredJobs && filteredJobs.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Job ID</TableHead>
                  <TableHead>Content</TableHead>
                  <TableHead>Engine</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>RSS Pings</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredJobs.map((job) => {
                  const status = statusConfig[job.status as keyof typeof statusConfig] || statusConfig.queued;
                  const StatusIcon = status.icon;
                  const engine = getEngineForJob(job.engineId);
                  const content = getContentForJob(job.contentItemId);
                  
                  return (
                    <TableRow key={job.id} data-testid={`row-job-${job.id}`}>
                      <TableCell className="font-mono text-xs">
                        {job.id.slice(0, 8)}
                      </TableCell>
                      <TableCell>
                        {content ? (
                          <div className="max-w-xs">
                            <p className="text-sm font-medium truncate">{content.title}</p>
                            {content.slug && (
                              <p className="text-xs text-muted-foreground font-mono truncate">{content.slug}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">Unknown</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {engine ? (
                          <div>
                            <p className="text-sm">{engine.name}</p>
                            <p className="text-xs text-muted-foreground capitalize">{engine.type.replace(/_/g, " ")}</p>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={status.color} data-testid={`badge-status-${job.id}`}>
                          <StatusIcon className={`h-3 w-3 mr-1 ${job.status === 'processing' ? 'animate-spin' : ''}`} />
                          {status.label}
                        </Badge>
                        {job.errorMessage && (
                          <p className="text-xs text-status-busy mt-1 max-w-xs truncate" title={job.errorMessage}>
                            {job.errorMessage}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(job.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <RssPingStatus jobId={job.id} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {job.publishedUrl && job.status === "success" && (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => pingRssMutation.mutate(job.id)}
                              disabled={pingRssMutation.isPending}
                              data-testid={`button-ping-${job.id}`}
                            >
                              <Rss className={`h-3 w-3 mr-2 ${pingRssMutation.isPending ? 'animate-spin' : ''}`} />
                              Ping
                            </Button>
                          )}
                          {job.publishedUrl ? (
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              asChild
                              data-testid={`button-view-${job.id}`}
                            >
                              <a href={job.publishedUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-3 w-3 mr-2" />
                                View
                              </a>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">No URL</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16">
              <Activity className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                {searchQuery || statusFilter !== "all" ? "No matching jobs" : "No jobs yet"}
              </h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                {searchQuery || statusFilter !== "all"
                  ? "Try adjusting your filters"
                  : "Publishing jobs will appear here once you launch a campaign."}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
