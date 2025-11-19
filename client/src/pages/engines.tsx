import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Plus, Server, Pencil, Pause, Play, FileText, Globe, Github, ClipboardList, Upload, Copy, Trash2, Power, PowerOff, X, Activity } from "lucide-react";
import type { Engine, PublishingPattern } from "@shared/schema";
import { AddEngineDialog } from "@/components/dialogs/add-engine-dialog";
import { BulkImportDialog } from "@/components/dialogs/bulk-import-dialog";
import { CloneEngineDialog } from "@/components/dialogs/clone-engine-dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const engineTypeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  telegraph: Server,
  wordpress: FileText,
  static_site: Globe,
  github_gist: Github,
  paste_platform: ClipboardList,
};

export default function Engines() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isBulkImportDialogOpen, setIsBulkImportDialogOpen] = useState(false);
  const [cloneEngine, setCloneEngine] = useState<Engine | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const { toast } = useToast();
  
  const { data: engines, isLoading } = useQuery<Engine[]>({
    queryKey: ["/api/engines"],
  });

  const { data: allPatterns } = useQuery<PublishingPattern[]>({
    queryKey: ["/api/patterns"],
  });

  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: { isActive?: boolean } }) => {
      const res = await apiRequest("POST", "/api/engines/bulk-update", { ids, updates });
      return await res.json();
    },
    onSuccess: (data: { updated: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/engines"] });
      toast({
        title: "Success",
        description: `Updated ${data.updated} engine(s)`,
      });
      setSelectedIds(new Set());
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update engines",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiRequest("POST", "/api/engines/bulk-delete", { ids });
      return await res.json();
    },
    onSuccess: (data: { deleted: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/engines"] });
      toast({
        title: "Success",
        description: `Deleted ${data.deleted} engine(s)`,
      });
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete engines",
        variant: "destructive",
      });
    },
  });

  const toggleSelection = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const toggleSelectAll = () => {
    if (!engines) return;
    if (selectedIds.size === engines.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(engines.map(e => e.id)));
    }
  };

  const handleEnableSelected = () => {
    bulkUpdateMutation.mutate({
      ids: Array.from(selectedIds),
      updates: { isActive: true },
    });
  };

  const handleDisableSelected = () => {
    bulkUpdateMutation.mutate({
      ids: Array.from(selectedIds),
      updates: { isActive: false },
    });
  };

  const handleDeleteSelected = () => {
    bulkDeleteMutation.mutate(Array.from(selectedIds));
  };

  const getHealthStatus = (engine: Engine) => {
    if (!engine.isActive) return { label: "Paused", color: "bg-muted text-muted-foreground" };
    if (engine.errorCount > 10) return { label: "Critical", color: "bg-status-busy/10 text-status-busy" };
    if (engine.errorCount > 5) return { label: "Warning", color: "bg-status-away/10 text-status-away" };
    return { label: "Healthy", color: "bg-status-online/10 text-status-online" };
  };

  const getRiskLevel = (riskScore: number) => {
    if (riskScore <= 30) return { label: "Low Risk", color: "bg-status-online/10 text-status-online" };
    if (riskScore <= 60) return { label: "Medium Risk", color: "bg-status-away/10 text-status-away" };
    return { label: "High Risk", color: "bg-status-busy/10 text-status-busy" };
  };

  const getUsagePercentage = (engine: Engine) => {
    return (engine.postsToday / engine.maxDailyPosts) * 100;
  };

  const allSelected = engines && engines.length > 0 && selectedIds.size === engines.length;
  const someSelected = selectedIds.size > 0 && selectedIds.size < (engines?.length || 0);

  return (
    <div className="space-y-8 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Engines</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your publishing engines across all platforms
          </p>
        </div>
        <div className="flex gap-3">
          {engines && engines.length > 0 && (
            <div className="flex items-center gap-2">
              <Checkbox
                checked={allSelected || someSelected}
                onCheckedChange={toggleSelectAll}
                data-testid="checkbox-select-all"
              />
              <span className="text-sm text-muted-foreground">
                Select All ({engines.length})
              </span>
            </div>
          )}
          <Button 
            variant="outline"
            onClick={() => setIsBulkImportDialogOpen(true)} 
            data-testid="button-import-engines"
          >
            <Upload className="h-4 w-4 mr-2" />
            Import Engines
          </Button>
          <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-add-engine">
            <Plus className="h-4 w-4 mr-2" />
            Add Engine
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardHeader className="space-y-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-20" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-8 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : engines && engines.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {engines.map((engine) => {
            const health = getHealthStatus(engine);
            const risk = getRiskLevel(engine.riskScore);
            const usagePercent = getUsagePercentage(engine);
            const IconComponent = engineTypeIcons[engine.type] || Server;
            const isSelected = selectedIds.has(engine.id);
            
            return (
              <Card 
                key={engine.id} 
                data-testid={`card-engine-${engine.id}`} 
                className={`hover-elevate ${isSelected ? 'ring-2 ring-primary' : ''}`}
              >
                <CardHeader className="space-y-0 pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => toggleSelection(engine.id)}
                        data-testid={`checkbox-engine-${engine.id}`}
                        className="mt-1"
                      />
                      <div className="flex-shrink-0">
                        <IconComponent className="h-6 w-6" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <CardTitle className="text-base font-semibold truncate" data-testid={`text-engine-name-${engine.id}`}>
                          {engine.name}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground mt-1 capitalize">
                          {engine.type.replace(/_/g, " ")}
                        </p>
                      </div>
                    </div>
                    <Badge className={`${health.color} flex-shrink-0`} data-testid={`badge-health-${engine.id}`}>
                      {health.label}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Daily Usage</span>
                      <span className="font-medium" data-testid={`text-usage-${engine.id}`}>
                        {engine.postsToday} / {engine.maxDailyPosts}
                      </span>
                    </div>
                    <Progress value={usagePercent} className="h-2" />
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground text-xs">Rate Limit/hr</p>
                      <p className="font-medium mt-1">{engine.rateLimitPerHour}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Errors</p>
                      <p className="font-medium mt-1" data-testid={`text-errors-${engine.id}`}>{engine.errorCount}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Risk Score</p>
                      <Badge className={`${risk.color} mt-1`} data-testid={`badge-risk-${engine.id}`}>
                        {engine.riskScore}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Pattern</p>
                      {(() => {
                        const latestPattern = allPatterns?.find(p => p.engineId === engine.id);
                        if (!latestPattern) {
                          return <p className="font-medium mt-1 text-muted-foreground">No data</p>;
                        }
                        const patternBadge = latestPattern.patternType === 'burst' || latestPattern.patternType === 'suspicious'
                          ? <Badge variant="destructive" className="mt-1" data-testid={`badge-pattern-${engine.id}`}>{latestPattern.patternType}</Badge>
                          : <Badge variant="outline" className="mt-1" data-testid={`badge-pattern-${engine.id}`}>{latestPattern.patternType}</Badge>;
                        return patternBadge;
                      })()}
                    </div>
                  </div>
                </CardContent>

                <CardFooter className="flex gap-2 border-t border-card-border pt-4">
                  <Button variant="outline" size="sm" className="flex-1" data-testid={`button-edit-${engine.id}`}>
                    <Pencil className="h-3 w-3 mr-2" />
                    Edit
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex-1"
                    onClick={() => setCloneEngine(engine)}
                    data-testid={`button-clone-${engine.id}`}
                  >
                    <Copy className="h-3 w-3 mr-2" />
                    Clone
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex-1"
                    data-testid={`button-toggle-${engine.id}`}
                  >
                    {engine.isActive ? (
                      <>
                        <Pause className="h-3 w-3 mr-2" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3 mr-2" />
                        Activate
                      </>
                    )}
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Server className="h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No engines configured</h3>
            <p className="text-sm text-muted-foreground mb-6 text-center max-w-md">
              Get started by adding your first publishing engine. Connect Telegraph clones, WordPress sites, or static platforms.
            </p>
            <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-add-first-engine">
              <Plus className="h-4 w-4 mr-2" />
              Add Your First Engine
            </Button>
          </CardContent>
        </Card>
      )}

      {selectedIds.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background shadow-lg">
          <div className="max-w-7xl mx-auto px-8 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Badge variant="secondary" className="text-sm" data-testid="badge-selected-count">
                  {selectedIds.size} selected
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds(new Set())}
                  data-testid="button-clear-selection"
                >
                  <X className="h-4 w-4 mr-2" />
                  Clear Selection
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleEnableSelected}
                  disabled={bulkUpdateMutation.isPending}
                  data-testid="button-enable-selected"
                >
                  <Power className="h-4 w-4 mr-2" />
                  Enable Selected
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisableSelected}
                  disabled={bulkUpdateMutation.isPending}
                  data-testid="button-disable-selected"
                >
                  <PowerOff className="h-4 w-4 mr-2" />
                  Disable Selected
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteDialogOpen(true)}
                  disabled={bulkDeleteMutation.isPending}
                  data-testid="button-delete-selected"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Selected
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedIds.size} engine(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the selected engines and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSelected}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AddEngineDialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen} />
      <BulkImportDialog open={isBulkImportDialogOpen} onOpenChange={setIsBulkImportDialogOpen} />
      <CloneEngineDialog 
        open={!!cloneEngine} 
        onOpenChange={(open) => !open && setCloneEngine(null)} 
        engine={cloneEngine} 
      />
    </div>
  );
}
