import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Pencil, Zap, Target, Loader2 } from "lucide-react";
import type { DistributionTemplate } from "@shared/schema";
import { useState } from "react";
import { CreateDistributionTemplateDialog } from "@/components/dialogs/create-distribution-template-dialog";

const PLATFORM_COLORS: Record<string, string> = {
  telegraph: "bg-blue-500",
  wordpress: "bg-purple-500",
  static_site: "bg-green-500",
  github_gist: "bg-gray-500",
  paste_platform: "bg-orange-500",
};

const PLATFORM_LABELS: Record<string, string> = {
  telegraph: "Telegraph",
  wordpress: "WordPress",
  static_site: "Static Site",
  github_gist: "GitHub Gist",
  paste_platform: "Paste Platform",
};

function AllocationBar({ allocations }: { allocations: Record<string, number> }) {
  const total = Object.values(allocations).reduce((a, b) => a + b, 0);
  if (total === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex h-3 w-full overflow-hidden rounded-md" data-testid="bar-allocations">
        {Object.entries(allocations).map(([platform, value]) => {
          if (value <= 0) return null;
          const pct = (value / total) * 100;
          return (
            <div
              key={platform}
              className={`${PLATFORM_COLORS[platform] || "bg-muted"}`}
              style={{ width: `${pct}%` }}
              title={`${PLATFORM_LABELS[platform] || platform}: ${value}%`}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {Object.entries(allocations).map(([platform, value]) => {
          if (value <= 0) return null;
          return (
            <div key={platform} className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <div className={`h-2 w-2 rounded-full ${PLATFORM_COLORS[platform] || "bg-muted"}`} />
              <span>{PLATFORM_LABELS[platform] || platform}: {value}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function DistributionTemplates() {
  const { toast } = useToast();
  const [createOpen, setCreateOpen] = useState(false);

  const { data: templates, isLoading } = useQuery<DistributionTemplate[]>({
    queryKey: ["/api/distribution-templates"],
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/distribution-templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/distribution-templates"] });
      toast({ title: "Template deleted", description: "The distribution template has been removed." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20" data-testid="loading-templates">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="page-distribution-templates">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-page-title">Distribution Templates</h1>
          <p className="text-muted-foreground">
            Pre-built strategies that control how content is distributed across publishing platforms.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} data-testid="button-create-template">
          <Plus className="h-4 w-4 mr-2" />
          Create Custom Template
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {templates?.map((template) => {
          const allocs = (template.allocations || {}) as Record<string, number>;
          return (
            <Card key={template.id} className="hover-elevate flex flex-col" data-testid={`card-template-${template.id}`}>
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div className="space-y-1">
                  <CardTitle className="text-base" data-testid={`text-template-name-${template.id}`}>
                    {template.name}
                  </CardTitle>
                  <CardDescription data-testid={`text-template-desc-${template.id}`}>
                    {template.description}
                  </CardDescription>
                </div>
                {template.isBuiltIn && (
                  <Badge variant="secondary" className="shrink-0" data-testid={`badge-builtin-${template.id}`}>
                    Built-in
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <AllocationBar allocations={allocs} />
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1.5" data-testid={`text-concurrency-${template.id}`}>
                    <Zap className="h-3.5 w-3.5" />
                    <span>{template.maxConcurrency} concurrent</span>
                  </div>
                  <div className="flex items-center gap-1.5" data-testid={`text-daily-target-${template.id}`}>
                    <Target className="h-3.5 w-3.5" />
                    <span>{template.maxDailyTarget?.toLocaleString()}/day</span>
                  </div>
                </div>
              </CardContent>
              {!template.isBuiltIn && (
                <CardFooter className="flex justify-end gap-2 border-t border-border pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid={`button-edit-template-${template.id}`}
                  >
                    <Pencil className="h-3.5 w-3.5 mr-1.5" />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteMutation.mutate(template.id)}
                    disabled={deleteMutation.isPending}
                    data-testid={`button-delete-template-${template.id}`}
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                    Delete
                  </Button>
                </CardFooter>
              )}
            </Card>
          );
        })}
      </div>

      {templates?.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-muted-foreground">No distribution templates found.</p>
          </CardContent>
        </Card>
      )}

      <CreateDistributionTemplateDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
