import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Plus, Server, Pencil, Pause, Play, FileText, Globe, Github, ClipboardList } from "lucide-react";
import type { Engine } from "@shared/schema";
import { AddEngineDialog } from "@/components/dialogs/add-engine-dialog";

const engineTypeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  telegraph: Server,
  wordpress: FileText,
  static_site: Globe,
  github_gist: Github,
  paste_platform: ClipboardList,
};

export default function Engines() {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  
  const { data: engines, isLoading } = useQuery<Engine[]>({
    queryKey: ["/api/engines"],
  });

  const getHealthStatus = (engine: Engine) => {
    if (!engine.isActive) return { label: "Paused", color: "bg-muted text-muted-foreground" };
    if (engine.errorCount > 10) return { label: "Critical", color: "bg-status-busy/10 text-status-busy" };
    if (engine.errorCount > 5) return { label: "Warning", color: "bg-status-away/10 text-status-away" };
    return { label: "Healthy", color: "bg-status-online/10 text-status-online" };
  };

  const getUsagePercentage = (engine: Engine) => {
    return (engine.postsToday / engine.maxDailyPosts) * 100;
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Engines</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage your publishing engines across all platforms
          </p>
        </div>
        <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-add-engine">
          <Plus className="h-4 w-4 mr-2" />
          Add Engine
        </Button>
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
            const usagePercent = getUsagePercentage(engine);
            const IconComponent = engineTypeIcons[engine.type] || Server;
            
            return (
              <Card key={engine.id} data-testid={`card-engine-${engine.id}`} className="hover-elevate">
                <CardHeader className="space-y-0 pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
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

      <AddEngineDialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen} />
    </div>
  );
}
