import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Filter, RefreshCw, ExternalLink, CheckCircle2, Clock, AlertCircle, Database } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { IndexingSubmission } from "@shared/schema";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const statusConfig = {
  pending: { icon: Clock, color: "bg-muted text-muted-foreground", label: "Pending" },
  success: { icon: CheckCircle2, color: "bg-status-online/10 text-status-online", label: "Success" },
  failed: { icon: AlertCircle, color: "bg-status-busy/10 text-status-busy", label: "Failed" },
};

const PAGE_SIZE = 50;

export default function Indexing() {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);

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
    // If we're on an empty page and not on page 1, go back to page 1
    if (displayItems.length === 0 && currentPage > 1 && !isLoading) {
      console.warn('[Indexing] Empty page detected, navigating back to page 1');
      setCurrentPage(1);
    }
  }, [displayItems, currentPage, isLoading]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Indexing History</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track all indexing submissions to search engines
          </p>
        </div>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => refetch()}
          data-testid="button-refresh"
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <CardTitle className="text-lg font-semibold">All Submissions</CardTitle>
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
                  <TableHead>URL</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted At</TableHead>
                  <TableHead className="text-right">Response</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayItems.map((submission) => {
                  const status = statusConfig[submission.status as keyof typeof statusConfig] || statusConfig.pending;
                  const StatusIcon = status.icon;
                  
                  return (
                    <TableRow key={submission.id} data-testid={`row-submission-${submission.id}`}>
                      <TableCell>
                        <div className="max-w-md">
                          <a 
                            href={submission.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-sm font-medium hover:text-primary hover:underline truncate inline-flex items-center gap-1"
                            data-testid={`link-url-${submission.id}`}
                          >
                            {submission.url}
                            <ExternalLink className="h-3 w-3 flex-shrink-0" />
                          </a>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="capitalize" data-testid={`badge-service-${submission.id}`}>
                          {submission.service}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={status.color} data-testid={`badge-status-${submission.id}`}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground" data-testid={`text-submitted-${submission.id}`}>
                        {new Date(submission.submittedAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        {submission.errorMessage ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                data-testid={`button-error-${submission.id}`}
                              >
                                <AlertCircle className="h-4 w-4 text-status-busy" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm">
                              <p className="text-xs">{submission.errorMessage}</p>
                            </TooltipContent>
                          </Tooltip>
                        ) : submission.responseData ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                data-testid={`button-response-${submission.id}`}
                              >
                                <CheckCircle2 className="h-4 w-4 text-status-online" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-sm">
                              <pre className="text-xs">{JSON.stringify(submission.responseData, null, 2)}</pre>
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="text-xs text-muted-foreground">No response</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16">
              <Database className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                {searchQuery || statusFilter !== "all" || serviceFilter !== "all" 
                  ? "No matching submissions" 
                  : "No indexing submissions yet"}
              </h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                {searchQuery || statusFilter !== "all" || serviceFilter !== "all"
                  ? "Try adjusting your filters to see more results."
                  : "Indexing submissions will appear here once URLs are submitted to search engines."}
              </p>
            </div>
          )}

          {!isLoading && displayItems.length > 0 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t">
              <div className="text-sm text-muted-foreground" data-testid="text-page-number">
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
