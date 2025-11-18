import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Plus, Globe, ExternalLink } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Domain, Engine } from "@shared/schema";
import { AddDomainDialog } from "@/components/dialogs/add-domain-dialog";

export default function Domains() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  
  const { data: domains, isLoading: domainsLoading } = useQuery<Domain[]>({
    queryKey: ["/api/domains"],
  });

  const { data: engines } = useQuery<Engine[]>({
    queryKey: ["/api/engines"],
  });

  const getEngineForDomain = (engineId: string | null) => {
    if (!engineId || !engines) return null;
    return engines.find(e => e.id === engineId);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Domains</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage domains and assign them to publishing engines
          </p>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-add-domain">
          <Plus className="h-4 w-4 mr-2" />
          Add Domain
        </Button>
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
                  <TableHead>Domain</TableHead>
                  <TableHead>Engine</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {domains.map((domain) => {
                  const engine = getEngineForDomain(domain.engineId);
                  return (
                    <TableRow key={domain.id} data-testid={`row-domain-${domain.id}`}>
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

      <AddDomainDialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen} />
    </div>
  );
}
