import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { type Engine } from "@shared/schema";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { z } from "zod";

const bulkDomainSchema = z.object({
  domains: z.string().min(1, "Please enter at least one domain"),
  engineId: z.string().min(1, "Please select an engine"),
});

type BulkDomainForm = z.infer<typeof bulkDomainSchema>;

interface BulkDomainDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface BulkAssignResult {
  created: number;
  failed: number;
  errors: string[];
}

export function BulkDomainDialog({ open, onOpenChange }: BulkDomainDialogProps) {
  const { toast } = useToast();
  const [result, setResult] = useState<BulkAssignResult | null>(null);

  const { data: engines } = useQuery<Engine[]>({
    queryKey: ["/api/engines"],
  });

  const form = useForm<BulkDomainForm>({
    resolver: zodResolver(bulkDomainSchema),
    defaultValues: {
      domains: "",
      engineId: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: BulkDomainForm) => {
      const domainList = data.domains
        .split("\n")
        .map(d => d.trim())
        .filter(d => d.length > 0);

      const response = await apiRequest("POST", "/api/domains/bulk-assign", {
        domains: domainList,
        engineId: data.engineId,
      });

      return response as unknown as BulkAssignResult;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/domains"] });
      setResult(data);
      
      if (data.created > 0) {
        toast({
          title: "Bulk import completed",
          description: `${data.created} domain(s) added successfully. ${data.failed} failed.`,
        });
      } else {
        toast({
          title: "Import failed",
          description: "No domains were added. Check the errors below.",
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: BulkDomainForm) => {
    setResult(null);
    createMutation.mutate(data);
  };

  const handleClose = () => {
    form.reset();
    setResult(null);
    onOpenChange(false);
  };

  const activeEngines = engines?.filter(e => e.isActive) || [];

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="dialog-bulk-domain">
        <DialogHeader>
          <DialogTitle>Bulk Add Domains</DialogTitle>
          <DialogDescription>
            Add multiple domains at once and assign them to an engine. Enter one domain per line.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="engineId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Assign to Engine</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-bulk-engine">
                        <SelectValue placeholder="Select an engine" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {activeEngines.map((engine) => (
                        <SelectItem key={engine.id} value={engine.id}>
                          {engine.name} ({engine.type.replace(/_/g, " ")})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    All domains will be assigned to this engine
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="domains"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Domains (one per line)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="example1.com&#10;https://example2.com&#10;example3.com"
                      className="min-h-[200px] font-mono text-sm"
                      {...field}
                      data-testid="textarea-domains"
                    />
                  </FormControl>
                  <FormDescription>
                    Enter domains with or without http:// or https://. One domain per line.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {result && (
              <div className="space-y-3">
                <Alert className={result.created > 0 ? "border-status-online" : "border-status-busy"}>
                  <div className="flex items-center gap-2">
                    {result.created > 0 ? (
                      <CheckCircle2 className="h-4 w-4 text-status-online" />
                    ) : (
                      <XCircle className="h-4 w-4 text-status-busy" />
                    )}
                    <AlertDescription>
                      <span className="font-medium">
                        {result.created} created, {result.failed} failed
                      </span>
                    </AlertDescription>
                  </div>
                </Alert>

                {result.errors.length > 0 && (
                  <div className="rounded-md border border-status-busy/20 p-3 max-h-[200px] overflow-y-auto">
                    <h4 className="text-sm font-medium text-status-busy mb-2">Errors:</h4>
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {result.errors.map((error, idx) => (
                        <li key={idx} className="font-mono" data-testid={`error-${idx}`}>
                          {error}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                data-testid="button-cancel"
              >
                {result ? "Close" : "Cancel"}
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                data-testid="button-bulk-submit"
              >
                {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Add Domains
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
