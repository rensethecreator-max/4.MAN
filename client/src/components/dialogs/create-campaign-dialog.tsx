import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { insertCampaignSchema, type InsertCampaign, type DistributionTemplate } from "@shared/schema";
import { Loader2 } from "lucide-react";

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

interface CreateCampaignDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateCampaignDialog({ open, onOpenChange }: CreateCampaignDialogProps) {
  const { toast } = useToast();

  const { data: templates } = useQuery<DistributionTemplate[]>({
    queryKey: ["/api/distribution-templates"],
  });

  const form = useForm<InsertCampaign>({
    resolver: zodResolver(insertCampaignSchema),
    defaultValues: {
      name: "",
      targetUrl: "",
      externalId: "",
      status: "pending",
      distributionTemplateId: null,
    },
  });

  const selectedTemplateId = form.watch("distributionTemplateId");
  const selectedTemplate = templates?.find((t) => t.id === selectedTemplateId);

  const createMutation = useMutation({
    mutationFn: (data: InsertCampaign) => apiRequest("POST", "/api/campaigns", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] });
      toast({
        title: "Campaign created",
        description: "Your campaign has been created successfully.",
      });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertCampaign) => {
    createMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" data-testid="dialog-create-campaign">
        <DialogHeader>
          <DialogTitle>Create Campaign</DialogTitle>
          <DialogDescription>
            Create a new content distribution campaign for your network.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Campaign Name</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Q1 2024 Product Launch" 
                      {...field} 
                      data-testid="input-campaign-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="targetUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Target URL (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="https://yoursite.com/landing-page" 
                      {...field}
                      value={field.value || ""}
                      data-testid="input-target-url"
                    />
                  </FormControl>
                  <FormDescription>
                    The primary URL you're promoting with this campaign
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="externalId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>External ID (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="4MSEO-12345" 
                      {...field}
                      value={field.value || ""}
                      data-testid="input-external-id"
                    />
                  </FormControl>
                  <FormDescription>
                    Reference ID from 4-Minute SEO or other systems
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="distributionTemplateId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Distribution Strategy (Optional)</FormLabel>
                  <Select
                    onValueChange={(value) => field.onChange(value === "_none" ? null : value)}
                    value={field.value || "_none"}
                  >
                    <FormControl>
                      <SelectTrigger data-testid="select-distribution-template">
                        <SelectValue placeholder="Select a distribution strategy..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="_none">No template (round-robin)</SelectItem>
                      {templates?.filter((t) => t.isActive).map((template) => (
                        <SelectItem key={template.id} value={template.id} data-testid={`option-template-${template.id}`}>
                          {template.name} - {template.description?.substring(0, 50)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Controls how content is distributed across platform types
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {selectedTemplate && (
              <div className="rounded-md border border-border p-3 space-y-2" data-testid="preview-template-allocations">
                <div className="text-xs font-medium text-muted-foreground">Allocation Preview</div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-md">
                  {Object.entries((selectedTemplate.allocations || {}) as Record<string, number>).map(([platform, value]) => {
                    if (value <= 0) return null;
                    const total = Object.values((selectedTemplate.allocations || {}) as Record<string, number>).reduce((a, b) => a + b, 0);
                    const pct = total > 0 ? (value / total) * 100 : 0;
                    return (
                      <div
                        key={platform}
                        className={`${PLATFORM_COLORS[platform] || "bg-muted"}`}
                        style={{ width: `${pct}%` }}
                      />
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {Object.entries((selectedTemplate.allocations || {}) as Record<string, number>).map(([platform, value]) => {
                    if (value <= 0) return null;
                    return (
                      <span key={platform} className="flex items-center gap-1 text-xs text-muted-foreground">
                        <span className={`h-1.5 w-1.5 rounded-full ${PLATFORM_COLORS[platform] || "bg-muted"}`} />
                        {PLATFORM_LABELS[platform] || platform}: {value}%
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit">
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Campaign
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
