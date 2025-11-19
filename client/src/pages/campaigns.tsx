import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Plus, FolderKanban, Rocket, Clock, CheckCircle2, AlertCircle, Pause, RefreshCw } from "lucide-react";
import type { Campaign } from "@shared/schema";
import { CreateCampaignDialog } from "@/components/dialogs/create-campaign-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

const statusConfig = {
  pending: { icon: Clock, color: "bg-muted text-muted-foreground", label: "Pending" },
  running: { icon: Rocket, color: "bg-status-away/10 text-status-away", label: "Running" },
  completed: { icon: CheckCircle2, color: "bg-status-online/10 text-status-online", label: "Completed" },
  failed: { icon: AlertCircle, color: "bg-status-busy/10 text-status-busy", label: "Failed" },
  paused: { icon: Pause, color: "bg-muted text-muted-foreground", label: "Paused" },
};

export default function Campaigns() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const { toast } = useToast();
  
  const { data: campaigns, isLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
  });

  const reindexCampaignMutation = useMutation({
    mutationFn: async (campaignId: string) => {
      const res = await apiRequest('POST', `/api/campaigns/${campaignId}/reindex`);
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
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Re-index failed",
        description: error.message || "Failed to re-index URLs",
      });
    },
  });

  const getProgressPercentage = (campaign: Campaign) => {
    if (campaign.totalItems === 0) return 0;
    return (campaign.completedItems / campaign.totalItems) * 100;
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Campaigns</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create and monitor content distribution campaigns
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-create-campaign">
          <Plus className="h-4 w-4 mr-2" />
          Create Campaign
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader className="space-y-2">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-32" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : campaigns && campaigns.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((campaign) => {
            const status = statusConfig[campaign.status as keyof typeof statusConfig] || statusConfig.pending;
            const StatusIcon = status.icon;
            const progress = getProgressPercentage(campaign);
            
            return (
              <Card key={campaign.id} data-testid={`card-campaign-${campaign.id}`} className="hover-elevate">
                <CardHeader className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base font-semibold flex-1 min-w-0 truncate" data-testid={`text-campaign-name-${campaign.id}`}>
                      {campaign.name}
                    </CardTitle>
                    <Badge className={`${status.color} flex-shrink-0`} data-testid={`badge-status-${campaign.id}`}>
                      <StatusIcon className="h-3 w-3 mr-1" />
                      {status.label}
                    </Badge>
                  </div>
                  {campaign.targetUrl && (
                    <p className="text-xs text-muted-foreground font-mono truncate">
                      Target: {campaign.targetUrl}
                    </p>
                  )}
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium" data-testid={`text-progress-${campaign.id}`}>
                        {campaign.completedItems} / {campaign.totalItems}
                      </span>
                    </div>
                    <Progress value={progress} className="h-2" />
                  </div>

                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground text-xs">Total</p>
                      <p className="font-medium mt-1">{campaign.totalItems}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Completed</p>
                      <p className="font-medium mt-1 text-status-online">{campaign.completedItems}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Failed</p>
                      <p className="font-medium mt-1 text-status-busy" data-testid={`text-failed-${campaign.id}`}>
                        {campaign.failedItems}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-card-border">
                    <p className="text-xs text-muted-foreground">
                      Created {new Date(campaign.createdAt).toLocaleDateString()}
                    </p>
                    {campaign.completedAt && (
                      <p className="text-xs text-muted-foreground">
                        Completed {new Date(campaign.completedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t border-card-border">
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="w-full"
                      onClick={() => reindexCampaignMutation.mutate(campaign.id)}
                      disabled={reindexCampaignMutation.isPending}
                      data-testid={`button-reindex-campaign-${campaign.id}`}
                    >
                      {reindexCampaignMutation.isPending ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Re-indexing...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Re-index All URLs
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <FolderKanban className="h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No campaigns yet</h3>
            <p className="text-sm text-muted-foreground mb-6 text-center max-w-md">
              Launch your first content distribution campaign to start publishing across your network.
            </p>
            <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-create-first-campaign">
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Campaign
            </Button>
          </CardContent>
        </Card>
      )}

      <CreateCampaignDialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen} />
    </div>
  );
}
