import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import type { Engine } from "@shared/schema";

interface CloneEngineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  engine: Engine | null;
}

const cloneFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
});

type CloneFormData = z.infer<typeof cloneFormSchema>;

export function CloneEngineDialog({ open, onOpenChange, engine }: CloneEngineDialogProps) {
  const { toast } = useToast();

  const form = useForm<CloneFormData>({
    resolver: zodResolver(cloneFormSchema),
    defaultValues: {
      name: engine ? `${engine.name} (Copy)` : "",
    },
  });

  const cloneMutation = useMutation({
    mutationFn: async (data: CloneFormData) => {
      if (!engine) throw new Error("No engine selected");
      return apiRequest("POST", `/api/engines/${engine.id}/clone`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/engines"] });
      toast({
        title: "Engine cloned",
        description: "Engine has been successfully duplicated. Remember to configure new credentials.",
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

  const onSubmit = (data: CloneFormData) => {
    cloneMutation.mutate(data);
  };

  if (open && engine && form.getValues("name") !== `${engine.name} (Copy)`) {
    form.setValue("name", `${engine.name} (Copy)`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" data-testid="dialog-clone-engine">
        <DialogHeader>
          <DialogTitle>Clone Engine</DialogTitle>
          <DialogDescription>
            Create a duplicate of "{engine?.name}" with the same settings. You'll need to configure new credentials.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New Engine Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Engine name" {...field} data-testid="input-clone-name" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-3 pt-4 border-t border-border">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={cloneMutation.isPending} data-testid="button-clone">
                {cloneMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Clone Engine
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
