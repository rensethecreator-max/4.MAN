import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Plus, FileText, Search, RefreshCw } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ContentItem, Campaign } from "@shared/schema";
import { AddContentDialog } from "@/components/dialogs/add-content-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

export default function ContentItems() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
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
    </div>
  );
}
