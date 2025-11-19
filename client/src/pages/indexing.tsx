import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Filter, RefreshCw, ExternalLink, CheckCircle2, Clock, AlertCircle, Database, Settings, Play, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import type { IndexingSubmission, IndexingConfig } from "@shared/schema";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

const statusConfig = {
  pending: { icon: Clock, color: "bg-muted text-muted-foreground", label: "Pending" },
  success: { icon: CheckCircle2, color: "bg-status-online/10 text-status-online", label: "Success" },
  failed: { icon: AlertCircle, color: "bg-status-busy/10 text-status-busy", label: "Failed" },
};

const PAGE_SIZE = 50;

export default function Indexing() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);

  // Configuration state
  const [strategy, setStrategy] = useState<string>("staggered");
  const [batchSize, setBatchSize] = useState<number>(100);
  const [minDelay, setMinDelay] = useState<number>(5000);
  const [maxDelay, setMaxDelay] = useState<number>(30000);
  const [randomizeDelay, setRandomizeDelay] = useState<boolean>(true);
  const [maxRetries, setMaxRetries] = useState<number>(3);

  // Fetch indexing configuration
  const { data: config, isLoading: configLoading } = useQuery<IndexingConfig>({
    queryKey: ['/api/indexing/config'],
  });

  // Fetch queue status
  const { data: queueStatus, isLoading: queueLoading } = useQuery<{
    pending: number;
    lastProcessedAt: string | null;
    isProcessing: boolean;
  }>({
    queryKey: ['/api/indexing/queue-status'],
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  // Update local state when config loads
  useEffect(() => {
    if (config) {
      setStrategy(config.strategy);
      setBatchSize(config.batchSize);
      setMinDelay(config.minDelay);
      setMaxDelay(config.maxDelay);
      setRandomizeDelay(config.randomizeDelay);
      setMaxRetries(config.maxRetries);
    }
  }, [config]);

  // Update config mutation
  const updateConfigMutation = useMutation({
    mutationFn: async (updates: Partial<IndexingConfig>) => {
      const response = await apiRequest('PUT', '/api/indexing/config', updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/indexing/config'] });
      toast({
        title: "Configuration updated",
        description: "Indexing strategy configuration has been saved successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message || "Failed to update configuration",
        variant: "destructive",
      });
    },
  });

  // Process queue mutation
  const processQueueMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/indexing/process-queue');
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/indexing/queue-status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/indexing/submissions'] });
      toast({
        title: "Queue processed",
        description: `Processed ${data.processed} URLs in ${data.batches} batches.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Processing failed",
        description: error.message || "Failed to process queue",
        variant: "destructive",
      });
    },
  });

  // Clear queue mutation
  const clearQueueMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('DELETE', '/api/indexing/queue');
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/indexing/queue-status'] });
      toast({
        title: "Queue cleared",
        description: `Removed ${data.clearedCount} pending URLs from queue.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Clear failed",
        description: error.message || "Failed to clear queue",
        variant: "destructive",
      });
    },
  });

  const handleSaveConfig = () => {
    updateConfigMutation.mutate({
      strategy: strategy as any,
      batchSize,
      minDelay,
      maxDelay,
      randomizeDelay,
      maxRetries,
    });
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, serviceFilter, searchQuery]);

  const queryKey = [
    '/api/indexing/submissions',
    {
      ...(statusFilter !== 'all' && { status: statusFilter }),
      ...(serviceFilter !== 'all' && { service: serviceFilter }),
      ...(searchQuery && { url: searchQuery }),
      limit: PAGE_SIZE + 1,
      offset: (currentPage - 1) * PAGE_SIZE,
    }
  ];

  const { data: submissions, isLoading, refetch } = useQuery<IndexingSubmission[]>({
    queryKey,
  });

  const paginationData = useMemo(() => {
    if (!submissions || submissions.length === 0) {
      return { displayItems: [], hasMore: false };
    }
    
    const hasMore = submissions.length > PAGE_SIZE;
    const displayItems = submissions.slice(0, PAGE_SIZE);
    
    return { displayItems, hasMore };
  }, [submissions]);

  const { displayItems, hasMore } = paginationData;

  useEffect(() => {
    if (displayItems.length === 0 && currentPage > 1 && !isLoading) {
      console.warn('[Indexing] Empty page detected, navigating back to page 1');
      setCurrentPage(1);
    }
  }, [displayItems, currentPage, isLoading]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Indexing Management</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configure intelligent indexing strategies and monitor submission queue
          </p>
        </div>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => {
            refetch();
            queryClient.invalidateQueries({ queryKey: ['/api/indexing/queue-status'] });
          }}
          data-testid="button-refresh"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Configuration Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-muted-foreground" />
            <div>
              <CardTitle className="text-lg font-semibold">Indexing Strategy Configuration</CardTitle>
              <CardDescription className="mt-1">
                Control how URLs are submitted to search engines for indexing
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {configLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Strategy Selector */}
                <div className="space-y-2">
                  <Label htmlFor="strategy">Indexing Strategy</Label>
                  <Select value={strategy} onValueChange={setStrategy}>
                    <SelectTrigger id="strategy" data-testid="select-strategy">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="immediate">Immediate - Submit instantly</SelectItem>
                      <SelectItem value="staggered">Staggered - Batched with random delays</SelectItem>
                      <SelectItem value="batched">Batched - Fixed-size batches at intervals</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {strategy === 'immediate' && 'URLs are submitted immediately after publishing'}
                    {strategy === 'staggered' && 'URLs are batched and submitted with random delays between batches'}
                    {strategy === 'batched' && 'URLs are collected and submitted in fixed-size batches at regular intervals'}
                  </p>
                </div>

                {/* Batch Size */}
                <div className="space-y-2">
                  <Label htmlFor="batchSize">Batch Size</Label>
                  <Input
                    id="batchSize"
                    type="number"
                    min="1"
                    max="1000"
                    value={batchSize}
                    onChange={(e) => setBatchSize(parseInt(e.target.value) || 100)}
                    data-testid="input-batch-size"
                  />
                  <p className="text-xs text-muted-foreground">
                    Number of URLs to submit per batch (1-1000)
                  </p>
                </div>

                {/* Min Delay */}
                <div className="space-y-2">
                  <Label htmlFor="minDelay">Minimum Delay (ms)</Label>
                  <Input
                    id="minDelay"
                    type="number"
                    min="0"
                    max="3600000"
                    value={minDelay}
                    onChange={(e) => setMinDelay(parseInt(e.target.value) || 5000)}
                    disabled={strategy === 'immediate'}
                    data-testid="input-min-delay"
                  />
                  <p className="text-xs text-muted-foreground">
                    Minimum delay between batches in milliseconds
                  </p>
                </div>

                {/* Max Delay */}
                <div className="space-y-2">
                  <Label htmlFor="maxDelay">Maximum Delay (ms)</Label>
                  <Input
                    id="maxDelay"
                    type="number"
                    min="0"
                    max="3600000"
                    value={maxDelay}
                    onChange={(e) => setMaxDelay(parseInt(e.target.value) || 30000)}
                    disabled={strategy === 'immediate'}
                    data-testid="input-max-delay"
                  />
                  <p className="text-xs text-muted-foreground">
                    Maximum delay between batches in milliseconds
                  </p>
                </div>

                {/* Max Retries */}
                <div className="space-y-2">
                  <Label htmlFor="maxRetries">Maximum Retries</Label>
                  <Input
                    id="maxRetries"
                    type="number"
                    min="0"
                    max="10"
                    value={maxRetries}
                    onChange={(e) => setMaxRetries(parseInt(e.target.value) || 3)}
                    data-testid="input-max-retries"
                  />
                  <p className="text-xs text-muted-foreground">
                    Number of retry attempts for failed submissions (0-10)
                  </p>
                </div>

                {/* Randomize Delay */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="randomizeDelay">Randomize Delay</Label>
                    <Switch
                      id="randomizeDelay"
                      checked={randomizeDelay}
                      onCheckedChange={setRandomizeDelay}
                      disabled={strategy === 'immediate'}
                      data-testid="switch-randomize-delay"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Add random jitter to delays for more natural submission patterns
                  </p>
                </div>
              </div>

              <Separator />

              <div className="flex justify-end">
                <Button
                  onClick={handleSaveConfig}
                  disabled={updateConfigMutation.isPending}
                  data-testid="button-save-config"
                >
                  {updateConfigMutation.isPending ? "Saving..." : "Save Configuration"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Queue Monitoring Section */}
      {strategy !== 'immediate' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-muted-foreground" />
                <div>
                  <CardTitle className="text-lg font-semibold">Indexing Queue</CardTitle>
                  <CardDescription className="mt-1">
                    Monitor and manage pending URL submissions
                  </CardDescription>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => processQueueMutation.mutate()}
                  disabled={processQueueMutation.isPending || (queueStatus?.pending || 0) === 0}
                  data-testid="button-process-queue"
                >
                  <Play className="h-4 w-4 mr-2" />
                  {processQueueMutation.isPending ? "Processing..." : "Process Now"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (confirm('Are you sure you want to clear all pending URLs from the queue?')) {
                      clearQueueMutation.mutate();
                    }
                  }}
                  disabled={clearQueueMutation.isPending || (queueStatus?.pending || 0) === 0}
                  data-testid="button-clear-queue"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Clear Queue
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {queueLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Pending URLs</p>
                  <p className="text-2xl font-semibold" data-testid="text-pending-count">
                    {queueStatus?.pending || 0}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Queue Status</p>
                  <div>
                    {queueStatus?.isProcessing ? (
                      <Badge variant="default" className="bg-status-away/10 text-status-away">
                        Processing
                      </Badge>
                    ) : (
                      <Badge variant="default" className="bg-status-online/10 text-status-online">
                        Ready
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Last Processed</p>
                  <p className="text-sm font-medium" data-testid="text-last-processed">
                    {queueStatus?.lastProcessedAt 
                      ? new Date(queueStatus.lastProcessedAt).toLocaleString()
                      : 'Never'}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Submissions History */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <CardTitle className="text-lg font-semibold">Submission History</CardTitle>
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search by URL or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-40" data-testid="select-filter-status">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={serviceFilter} onValueChange={setServiceFilter}>
                <SelectTrigger className="w-full sm:w-40" data-testid="select-filter-service">
                  <Database className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Service" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Services</SelectItem>
                  <SelectItem value="bing">Bing</SelectItem>
                  <SelectItem value="yandex">Yandex</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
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
          ) : displayItems.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead className="w-24">Service</TableHead>
                  <TableHead>URL</TableHead>
                  <TableHead className="w-40">Submitted</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayItems.map((submission) => {
                  const StatusIcon = statusConfig[submission.status as keyof typeof statusConfig].icon;
                  const statusColor = statusConfig[submission.status as keyof typeof statusConfig].color;
                  const statusLabel = statusConfig[submission.status as keyof typeof statusConfig].label;

                  return (
                    <TableRow key={submission.id} data-testid={`row-submission-${submission.id}`}>
                      <TableCell>
                        <Badge variant="default" className={statusColor}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {statusLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize">
                          {submission.service}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <a 
                              href={submission.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 hover:text-primary transition-colors max-w-md truncate"
                              data-testid={`link-url-${submission.id}`}
                            >
                              <span className="truncate">{submission.url}</span>
                              <ExternalLink className="h-3 w-3 flex-shrink-0" />
                            </a>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="max-w-sm break-all">{submission.url}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(submission.submittedAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <Database className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p className="text-sm">No indexing submissions found</p>
              {(statusFilter !== 'all' || serviceFilter !== 'all' || searchQuery) && (
                <p className="text-xs mt-2">Try adjusting your filters</p>
              )}
            </div>
          )}

          {/* Pagination */}
          {displayItems.length > 0 && (
            <div className="flex items-center justify-between pt-4 border-t">
              <div className="text-sm text-muted-foreground">
                Page {currentPage}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  data-testid="button-prev-page"
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(p => p + 1)}
                  disabled={!hasMore}
                  data-testid="button-next-page"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
