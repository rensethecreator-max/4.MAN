import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Plus, Globe, ExternalLink, ListPlus, Trash2, Power, PowerOff, X, GitBranch } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Domain, Engine } from "@shared/schema";
import { AddDomainDialog } from "@/components/dialogs/add-domain-dialog";
import { BulkDomainDialog } from "@/components/dialogs/bulk-domain-dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Domains() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isBulkDialogOpen, setIsBulkDialogOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [reassignEngineId, setReassignEngineId] = useState<string>("");
  const { toast } = useToast();
  
  const { data: domains, isLoading: domainsLoading } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const { data: engines } = useQuery<Engine[]>({
    queryKey: ["/api/engines"],
  });

  const bulkUpdateMutation = useMutation({
    mutationFn: async ({ ids, updates }: { ids: string[], updates: { isActive?: boolean; engineId?: string } }) => {
      const res = await apiRequest("POST", "/api/domains/bulk-update", { ids, updates });
      return await res.json();
    },
    onSuccess: (data: { updated: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      toast({
        title: "Success",
        description: `Updated ${data.updated} domain(s)`,
      });
      setSelectedIds(new Set());
      setReassignEngineId("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update domains",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const res = await apiRequest("POST", "/api/domains/bulk-delete", { ids });
      return await res.json();
    },
    onSuccess: (data: { deleted: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      toast({
        title: "Success",
        description: `Deleted ${data.deleted} domain(s)`,
      });
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete domains",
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
    if (!domains) return;
    if (selectedIds.size === domains.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(domains.map(d => d.id)));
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

  const handleReassignSelected = () => {
    if (!reassignEngineId) {
      toast({
        title: "Error",
        description: "Please select an engine",
        variant: "destructive",
      });
      return;
    }
    bulkUpdateMutation.mutate({
      ids: Array.from(selectedIds),
      updates: { engineId: reassignEngineId },
    });
  };

  const handleDeleteSelected = () => {
    bulkDeleteMutation.mutate(Array.from(selectedIds));
  };

  const getEngineForDomain = (engineId: string | null) => {
    if (!engineId || !engines) return null;
    return engines.find(e => e.id === engineId);
  };

  const getRiskLevel = (riskScore: number) => {
    if (riskScore <= 30) return { label: "Low Risk", color: "bg-status-online/10 text-status-online" };
    if (riskScore <= 60) return { label: "Medium Risk", color: "bg-status-away/10 text-status-away" };
    return { label: "High Risk", color: "bg-status-busy/10 text-status-busy" };
  };

  const allSelected = domains && domains.length > 0 && selectedIds.size === domains.length;
  const someSelected = selectedIds.size > 0 && selectedIds.size < (domains?.length || 0);

  return (
    <div className="space-y-8 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Domains</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage domains and assign them to publishing engines
          </p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={() => setIsBulkDialogOpen(true)} 
            data-testid="button-bulk-add-domains"
          >
            <ListPlus className="h-4 w-4 mr-2" />
            Bulk Add Domains
          </Button>
          <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-add-domain">
            <Plus className="h-4 w-4 mr-2" />
            Add Domain
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">All Domains</CardTitle>
        </CardHeader>
        <CardContent>
          {domainsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4 p-3">
                  <Skeleton className="h-10 w-10" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                </div>
              ))}
            </div>
          ) : domains && domains.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={allSelected || someSelected}
                      onCheckedChange={toggleSelectAll}
                      data-testid="checkbox-select-all-domains"
                    />
                  </TableHead>
                  <TableHead>Domain</TableHead>
                  <TableHead>Engine</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Risk Score</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {domains.map((domain) => {
                  const engine = getEngineForDomain(domain.engineId);
                  const risk = getRiskLevel(domain.riskScore);
                  const isSelected = selectedIds.has(domain.id);
                  return (
                    <TableRow 
                      key={domain.id} 
                      data-testid={`row-domain-${domain.id}`}
                      className={isSelected ? 'bg-muted/50' : ''}
                    >
                      <TableCell>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSelection(domain.id)}
                          data-testid={`checkbox-domain-${domain.id}`}
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Globe className="h-4 w-4 text-muted-foreground" />
                          <span data-testid={`text-domain-${domain.id}`}>{domain.domain}</span>
                          <Button variant="ghost" size="icon" className="h-6 w-6">
                            <ExternalLink className="h-3 w-3" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        {engine ? (
                          <div className="flex items-center gap-2">
                            <span className="text-sm">{engine.name}</span>
                            <Badge variant="outline" className="text-xs capitalize">
                              {engine.type.replace(/_/g, " ")}
                            </Badge>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">Not assigned</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge 
                          className={domain.isActive ? "bg-status-online/10 text-status-online" : "bg-muted text-muted-foreground"}
                          data-testid={`badge-status-${domain.id}`}
                        >
                          {domain.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={risk.color} data-testid={`badge-risk-${domain.id}`}>
                          {domain.riskScore}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(domain.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="sm" data-testid={`button-edit-${domain.id}`}>
                            Edit
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-16">
              <Globe className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No domains yet</h3>
              <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
                Add domains to start building your publishing network. Assign them to engines for automated content distribution.
              </p>
              <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-add-first-domain">
                <Plus className="h-4 w-4 mr-2" />
                Add Your First Domain
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedIds.size > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background shadow-lg">
          <div className="max-w-7xl mx-auto px-8 py-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Badge variant="secondary" className="text-sm" data-testid="badge-selected-count-domains">
                  {selectedIds.size} selected
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds(new Set())}
                  data-testid="button-clear-selection-domains"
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
                  data-testid="button-enable-selected-domains"
                >
                  <Power className="h-4 w-4 mr-2" />
                  Enable Selected
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisableSelected}
                  disabled={bulkUpdateMutation.isPending}
                  data-testid="button-disable-selected-domains"
                >
                  <PowerOff className="h-4 w-4 mr-2" />
                  Disable Selected
                </Button>
                <div className="flex items-center gap-2">
                  <Select value={reassignEngineId} onValueChange={setReassignEngineId}>
                    <SelectTrigger className="w-[200px]" data-testid="select-reassign-engine">
                      <SelectValue placeholder="Select engine..." />
                    </SelectTrigger>
                    <SelectContent>
                      {engines?.map((engine) => (
                        <SelectItem key={engine.id} value={engine.id}>
                          {engine.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleReassignSelected}
                    disabled={bulkUpdateMutation.isPending || !reassignEngineId}
                    data-testid="button-reassign-selected"
                  >
                    <GitBranch className="h-4 w-4 mr-2" />
                    Reassign
                  </Button>
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteDialogOpen(true)}
                  disabled={bulkDeleteMutation.isPending}
                  data-testid="button-delete-selected-domains"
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
            <AlertDialogTitle>Delete {selectedIds.size} domain(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the selected domains and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-domains">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSelected}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-domains"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AddDomainDialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen} />
      <BulkDomainDialog open={isBulkDialogOpen} onOpenChange={setIsBulkDialogOpen} />
    </div>
  );
}
