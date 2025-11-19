import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Plus, FileText, Search, RefreshCw, Shield, AlertTriangle, CheckCircle } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ContentItem, Campaign } from "@shared/schema";
import { AddContentDialog } from "@/components/dialogs/add-content-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface SafetyIssue {
  type: string;
  severity: 'low' | 'medium' | 'high';
  message: string;
  details?: any;
}

interface SafetyCheckResult {
  passed: boolean;
  issues: SafetyIssue[];
}

export default function ContentItems() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [safetyCheckResult, setSafetyCheckResult] = useState<SafetyCheckResult | null>(null);
  const [selectedContentTitle, setSelectedContentTitle] = useState<string>("");
  const { toast } = useToast();
  
  const { data: contentItems, isLoading: contentLoading } = useQuery<ContentItem[]>({
    queryKey: ["/api/content-items"],
  });

  const { data: campaigns } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
  });

  const reindexMutation = useMutation({
    mutationFn: async (contentItemId: string) => {
      const res = await apiRequest('POST', `/api/content/${contentItemId}/reindex`);
      const data = await res.json();
      return data;
    },
    onSuccess: (data: any) => {
      const message = data.success 
        ? `Re-indexed ${data.urlCount} URL(s) successfully`
        : `Partial failure: ${data.message || 'Some URLs failed'}`;
      
      toast({
        title: data.success ? "Success" : "Warning",
        description: message,
        variant: data.success ? "default" : "destructive",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/indexing/submissions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/content-items"] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Re-index failed",
        description: error.message || "Failed to re-index URLs",
      });
    },
  });

  const safetyCheckMutation = useMutation({
    mutationFn: async ({ contentId, title }: { contentId: string; title: string }) => {
      const res = await apiRequest('POST', `/api/content-items/${contentId}/safety-check`);
      const data = await res.json();
      return { result: data, title };
    },
    onSuccess: ({ result, title }: { result: SafetyCheckResult; title: string }) => {
      setSafetyCheckResult(result);
      setSelectedContentTitle(title);
      queryClient.invalidateQueries({ queryKey: ["/api/safety-checks"] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Safety check failed",
        description: error.message || "Failed to run safety checks",
      });
    },
  });

  const getCampaignForContent = (campaignId: string) => {
    if (!campaigns) return null;
    return campaigns.find(c => c.id === campaignId);
  };

  const filteredContent = contentItems?.filter(item =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.slug?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Content</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage content items for distribution across your network
          </p>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-add-content">
          <Plus className="h-4 w-4 mr-2" />
          Add Content
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="text-lg font-semibold">All Content Items</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search content..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-content"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {contentLoading ? (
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
          ) : filteredContent && filteredContent.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredContent.map((item) => {
                  const campaign = getCampaignForContent(item.campaignId);
                  return (
                    <TableRow key={item.id} data-testid={`row-content-${item.id}`}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate" data-testid={`text-title-${item.id}`}>{item.title}</p>
                            {item.slug && (
                              <p className="text-xs text-muted-foreground font-mono truncate">{item.slug}</p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {campaign ? (
                          <span className="text-sm">{campaign.name}</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">No campaign</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {item.tags && item.tags.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.tags.slice(0, 3).map((tag, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                            {item.tags.length > 3 && (
                              <Badge variant="outline" className="text-xs">
                                +{item.tags.length - 3}
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">No tags</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" data-testid={`button-view-${item.id}`}>
                            View
                          </Button>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => safetyCheckMutation.mutate({ contentId: item.id, title: item.title })}
                                disabled={safetyCheckMutation.isPending}
                                data-testid={`button-safety-${item.id}`}
                              >
                                {safetyCheckMutation.isPending ? (
                                  <Shield className="h-4 w-4 animate-pulse" />
                                ) : (
                                  <Shield className="h-4 w-4" />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Run safety check</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="sm"
                                onClick={() => reindexMutation.mutate(item.id)}
                                disabled={reindexMutation.isPending}
                                data-testid={`button-reindex-${item.id}`}
                              >
                                {reindexMutation.isPending ? (
                                  <RefreshCw className="h-4 w-4 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-4 w-4" />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Re-index to search engines</TooltipContent>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16">
              <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">
                {searchQuery ? "No matching content" : "No content items yet"}
              </h3>
              <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
                {searchQuery
                  ? "Try adjusting your search terms"
                  : "Add content items that will be distributed across your publishing network."}
              </p>
              {!searchQuery && (
                <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-add-first-content">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Your First Content
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <AddContentDialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen} />
      
      <Dialog open={safetyCheckResult !== null} onOpenChange={() => setSafetyCheckResult(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {safetyCheckResult?.passed ? (
                <>
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  Safety Check Passed
                </>
              ) : (
                <>
                  <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  Safety Issues Detected
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              Content: {selectedContentTitle}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {safetyCheckResult?.passed ? (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3 text-green-600">
                    <CheckCircle className="h-6 w-6" />
                    <div>
                      <p className="font-medium">All safety checks passed</p>
                      <p className="text-sm text-muted-foreground">No issues detected with this content</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {safetyCheckResult?.issues.map((issue, idx) => {
                  const severityColor = {
                    high: 'destructive',
                    medium: 'default',
                    low: 'outline'
                  }[issue.severity] as 'destructive' | 'default' | 'outline';

                  return (
                    <Card key={idx} className="border-l-4" style={{
                      borderLeftColor: issue.severity === 'high' ? 'hsl(var(--destructive))' : 
                                      issue.severity === 'medium' ? 'hsl(var(--warning))' : 
                                      'hsl(var(--muted-foreground))'
                    }}>
                      <CardContent className="pt-6">
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <Badge variant={severityColor} data-testid={`badge-severity-${issue.severity}`}>
                                  {issue.severity.toUpperCase()}
                                </Badge>
                                <span className="text-xs text-muted-foreground font-mono">{issue.type}</span>
                              </div>
                              <p className="text-sm font-medium">{issue.message}</p>
                            </div>
                          </div>
                          {issue.details && Object.keys(issue.details).length > 0 && (
                            <div className="mt-3 text-xs text-muted-foreground bg-muted p-3 rounded">
                              <pre className="whitespace-pre-wrap">
                                {JSON.stringify(issue.details, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
          
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setSafetyCheckResult(null)} data-testid="button-close-dialog">
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
