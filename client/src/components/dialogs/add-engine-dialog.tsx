import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { insertEngineSchema, type InsertEngine, ENGINE_TYPES } from "@shared/schema";
import { Loader2 } from "lucide-react";

interface AddEngineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddEngineDialog({ open, onOpenChange }: AddEngineDialogProps) {
  const { toast } = useToast();
  const [authFields, setAuthFields] = useState<Array<{ key: string; value: string }>>([]);

  const form = useForm<InsertEngine>({
    resolver: zodResolver(insertEngineSchema),
    defaultValues: {
      name: "",
      type: "telegraph",
      baseUrl: "",
      rateLimitPerHour: 100,
      maxDailyPosts: 1000,
      isActive: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertEngine) => {
      const authJson = authFields.length > 0 
        ? Object.fromEntries(authFields.map(f => [f.key, f.value]))
        : null;
      
      return apiRequest("POST", "/api/engines", {
        ...data,
        authJson,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engines"] });
      toast({
        title: "Engine added",
        description: "Publishing engine has been configured successfully.",
      });
      form.reset();
      setAuthFields([]);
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

  const onSubmit = (data: InsertEngine) => {
    createMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]" data-testid="dialog-add-engine">
        <DialogHeader>
          <DialogTitle>Add Publishing Engine</DialogTitle>
          <DialogDescription>
            Configure a new publishing engine for your network. This can be a Telegraph clone, WordPress site, or static platform.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine Name</FormLabel>
                    <FormControl>
                      <Input placeholder="My Telegraph Clone #1" {...field} data-testid="input-engine-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-engine-type">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ENGINE_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="baseUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Base URL (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="https://example.com" 
                      {...field} 
                      value={field.value || ""}
                      data-testid="input-base-url"
                    />
                  </FormControl>
                  <FormDescription>
                    The base URL where this engine is hosted
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="rateLimitPerHour"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rate Limit (per hour)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        {...field}
                        onChange={e => field.onChange(parseInt(e.target.value))}
                        data-testid="input-rate-limit"
                      />
                    </FormControl>
                    <FormDescription>Posts per hour</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxDailyPosts"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max Daily Posts</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        {...field}
                        onChange={e => field.onChange(parseInt(e.target.value))}
                        data-testid="input-max-daily"
                      />
                    </FormControl>
                    <FormDescription>Maximum posts per day</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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
                Add Engine
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
