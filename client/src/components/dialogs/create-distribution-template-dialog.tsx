import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";
import { z } from "zod";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  telegraph: z.coerce.number().min(0).max(100).default(0),
  wordpress: z.coerce.number().min(0).max(100).default(0),
  static_site: z.coerce.number().min(0).max(100).default(0),
  github_gist: z.coerce.number().min(0).max(100).default(0),
  paste_platform: z.coerce.number().min(0).max(100).default(0),
  maxConcurrency: z.coerce.number().int().min(1).max(50).default(5),
  maxDailyTarget: z.coerce.number().int().min(1).default(10000),
});

type FormValues = z.infer<typeof formSchema>;

interface CreateDistributionTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateDistributionTemplateDialog({ open, onOpenChange }: CreateDistributionTemplateDialogProps) {
  const { toast } = useToast();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      description: "",
      telegraph: 60,
      wordpress: 25,
      static_site: 5,
      github_gist: 5,
      paste_platform: 5,
      maxConcurrency: 5,
      maxDailyTarget: 10000,
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: FormValues) => {
      const { telegraph, wordpress, static_site, github_gist, paste_platform, ...rest } = data;
      return apiRequest("POST", "/api/distribution-templates", {
        ...rest,
        templateType: "custom",
        isBuiltIn: false,
        isActive: true,
        allocations: { telegraph, wordpress, static_site, github_gist, paste_platform },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/distribution-templates"] });
      toast({ title: "Template created", description: "Your custom distribution template has been created." });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const onSubmit = (data: FormValues) => {
    const total = data.telegraph + data.wordpress + data.static_site + data.github_gist + data.paste_platform;
    if (total !== 100) {
      toast({ title: "Invalid allocations", description: `Allocations must total 100%. Current total: ${total}%`, variant: "destructive" });
      return;
    }
    createMutation.mutate(data);
  };

  const watchedValues = form.watch(["telegraph", "wordpress", "static_site", "github_gist", "paste_platform"]);
  const total = watchedValues.reduce((sum, v) => sum + (Number(v) || 0), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" data-testid="dialog-create-template">
        <DialogHeader>
          <DialogTitle>Create Custom Template</DialogTitle>
          <DialogDescription>
            Define a custom distribution strategy. Allocations must total 100%.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Template Name</FormLabel>
                  <FormControl>
                    <Input placeholder="My Custom Strategy" {...field} data-testid="input-template-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="Describe your strategy..." {...field} data-testid="input-template-description" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Platform Allocations</span>
                <span className={`text-xs font-medium ${total === 100 ? "text-green-600 dark:text-green-400" : "text-destructive"}`} data-testid="text-allocation-total">
                  Total: {total}%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { name: "telegraph" as const, label: "Telegraph" },
                  { name: "wordpress" as const, label: "WordPress" },
                  { name: "static_site" as const, label: "Static Site" },
                  { name: "github_gist" as const, label: "GitHub Gist" },
                  { name: "paste_platform" as const, label: "Paste Platform" },
                ].map(({ name, label }) => (
                  <FormField
                    key={name}
                    control={form.control}
                    name={name}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs">{label} (%)</FormLabel>
                        <FormControl>
                          <Input type="number" min={0} max={100} {...field} data-testid={`input-alloc-${name}`} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="maxConcurrency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Max Concurrency</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} max={50} {...field} data-testid="input-max-concurrency" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="maxDailyTarget"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">Max Daily Target</FormLabel>
                    <FormControl>
                      <Input type="number" min={1} {...field} data-testid="input-max-daily-target" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-template">
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-template">
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Template
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
