import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertWebhookConfigSchema } from "@shared/schema";
import type { WebhookConfig, WebhookDelivery } from "@shared/schema";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, TestTube, Eye, Edit } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  url: z.string().url("Must be a valid URL"),
  events: z.array(z.string()).min(1, "At least one event must be selected"),
  secret: z.string().min(16, "Secret must be at least 16 characters"),
  maxRetries: z.number().min(0).max(10),
  retryDelaySeconds: z.number().min(1).max(3600),
  timeoutSeconds: z.number().min(1).max(300),
  isActive: z.boolean(),
});

type FormData = z.infer<typeof formSchema>;

export default function WebhooksPage() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<WebhookConfig | null>(null);
  const [deletingWebhook, setDeletingWebhook] = useState<WebhookConfig | null>(null);
  const [viewingDeliveries, setViewingDeliveries] = useState<string | null>(null);
  const { toast } = useToast();

  const { data: webhooks = [], isLoading } = useQuery<WebhookConfig[]>({
    queryKey: ["/api/webhooks"],
  });

  const createMutation = useMutation({
    mutationFn: (data: FormData) => apiRequest("POST", "/api/webhooks", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/webhooks"] });
      setCreateDialogOpen(false);
      toast({ title: "Webhook created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<FormData> }) => 
      apiRequest("PATCH", `/api/webhooks/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/webhooks"] });
      setEditingWebhook(null);
      toast({ title: "Webhook updated successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/webhooks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/webhooks"] });
      setDeletingWebhook(null);
      toast({ title: "Webhook deleted successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => apiRequest("POST", `/api/webhooks/${id}/test`),
    onSuccess: () => {
      toast({ title: "Test webhook triggered successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest("PATCH", `/api/webhooks/${id}`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/webhooks"] });
      toast({ title: "Webhook status updated" });
    },
  });

  return (
    <div className="space-y-6" data-testid="page-webhooks">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="heading-webhooks">Webhooks</h1>
          <p className="text-sm text-muted-foreground" data-testid="text-description">
            Configure webhooks to receive real-time notifications when jobs and campaigns complete
          </p>
        </div>
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-webhook">
              <Plus className="w-4 h-4 mr-2" />
              Create Webhook
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Webhook</DialogTitle>
              <DialogDescription>
                Configure a new webhook endpoint to receive event notifications
              </DialogDescription>
            </DialogHeader>
            <WebhookForm
              onSubmit={(data) => createMutation.mutate(data)}
              isPending={createMutation.isPending}
            />
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Loading webhooks...</p>
          </CardContent>
        </Card>
      ) : webhooks.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-sm text-muted-foreground">No webhooks configured yet.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Webhook Configurations</CardTitle>
            <CardDescription>Manage your webhook endpoints and view delivery logs</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead data-testid="header-name">Name</TableHead>
                  <TableHead data-testid="header-url">URL</TableHead>
                  <TableHead data-testid="header-events">Events</TableHead>
                  <TableHead data-testid="header-status">Status</TableHead>
                  <TableHead data-testid="header-actions">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {webhooks.map((webhook) => (
                  <TableRow key={webhook.id} data-testid={`row-webhook-${webhook.id}`}>
                    <TableCell data-testid={`text-name-${webhook.id}`}>{webhook.name}</TableCell>
                    <TableCell data-testid={`text-url-${webhook.id}`} className="font-mono text-sm">
                      {webhook.url}
                    </TableCell>
                    <TableCell data-testid={`text-events-${webhook.id}`}>
                      <div className="flex flex-wrap gap-1">
                        {webhook.events.map((event) => (
                          <Badge key={event} variant="secondary" data-testid={`badge-event-${event}`}>
                            {event}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell data-testid={`text-status-${webhook.id}`}>
                      <Switch
                        checked={webhook.isActive}
                        onCheckedChange={(checked) =>
                          toggleActiveMutation.mutate({ id: webhook.id, isActive: checked })
                        }
                        data-testid={`switch-active-${webhook.id}`}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => testMutation.mutate(webhook.id)}
                          disabled={testMutation.isPending}
                          data-testid={`button-test-${webhook.id}`}
                        >
                          <TestTube className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setViewingDeliveries(webhook.id)}
                          data-testid={`button-view-deliveries-${webhook.id}`}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingWebhook(webhook)}
                          data-testid={`button-edit-${webhook.id}`}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDeletingWebhook(webhook)}
                          data-testid={`button-delete-${webhook.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!editingWebhook} onOpenChange={() => setEditingWebhook(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Webhook</DialogTitle>
            <DialogDescription>Update webhook configuration</DialogDescription>
          </DialogHeader>
          {editingWebhook && (
            <WebhookForm
              webhook={editingWebhook}
              onSubmit={(data) =>
                updateMutation.mutate({ id: editingWebhook.id, data })
              }
              isPending={updateMutation.isPending}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingWebhook} onOpenChange={() => setDeletingWebhook(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Webhook?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the webhook "{deletingWebhook?.name}" and all its delivery history.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingWebhook && deleteMutation.mutate(deletingWebhook.id)}
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!viewingDeliveries} onOpenChange={() => setViewingDeliveries(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Webhook Deliveries</DialogTitle>
            <DialogDescription>Recent delivery attempts for this webhook</DialogDescription>
          </DialogHeader>
          {viewingDeliveries && <WebhookDeliveries webhookId={viewingDeliveries} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function WebhookForm({
  webhook,
  onSubmit,
  isPending,
}: {
  webhook?: WebhookConfig;
  onSubmit: (data: FormData) => void;
  isPending: boolean;
}) {
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: webhook
      ? {
          name: webhook.name,
          url: webhook.url,
          events: webhook.events,
          secret: webhook.secret,
          maxRetries: webhook.maxRetries,
          retryDelaySeconds: webhook.retryDelaySeconds,
          timeoutSeconds: webhook.timeoutSeconds,
          isActive: webhook.isActive,
        }
      : {
          name: "",
          url: "",
          events: [],
          secret: "",
          maxRetries: 3,
          retryDelaySeconds: 60,
          timeoutSeconds: 30,
          isActive: true,
        },
  });

  const eventOptions = [
    { value: "job.completed", label: "Job Completed" },
    { value: "job.failed", label: "Job Failed" },
    { value: "campaign.completed", label: "Campaign Completed" },
    { value: "campaign.failed", label: "Campaign Failed" },
  ];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="Production Webhook" {...field} data-testid="input-name" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel>URL</FormLabel>
              <FormControl>
                <Input
                  placeholder="https://api.example.com/webhooks"
                  {...field}
                  data-testid="input-url"
                />
              </FormControl>
              <FormDescription>The endpoint that will receive webhook POSTs</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="events"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Events</FormLabel>
              <FormDescription>Select which events trigger this webhook</FormDescription>
              <div className="space-y-2">
                {eventOptions.map((option) => (
                  <div key={option.value} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={option.value}
                      checked={field.value.includes(option.value)}
                      onChange={(e) => {
                        const updated = e.target.checked
                          ? [...field.value, option.value]
                          : field.value.filter((v) => v !== option.value);
                        field.onChange(updated);
                      }}
                      data-testid={`checkbox-event-${option.value}`}
                    />
                    <label htmlFor={option.value}>{option.label}</label>
                  </div>
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="secret"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Secret</FormLabel>
              <FormControl>
                <Input
                  type="password"
                  placeholder="Minimum 16 characters"
                  {...field}
                  data-testid="input-secret"
                />
              </FormControl>
              <FormDescription>
                Used to generate HMAC signature (sent in X-Webhook-Signature header)
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="maxRetries"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max Retries</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    max="10"
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value))}
                    data-testid="input-max-retries"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="retryDelaySeconds"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Retry Delay (s)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="1"
                    max="3600"
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value))}
                    data-testid="input-retry-delay"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="timeoutSeconds"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Timeout (s)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="1"
                    max="300"
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value))}
                    data-testid="input-timeout"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between">
              <div>
                <FormLabel>Active</FormLabel>
                <FormDescription>Enable this webhook to receive events</FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  data-testid="switch-is-active"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-4">
          <Button type="submit" disabled={isPending} data-testid="button-submit">
            {isPending ? "Saving..." : webhook ? "Update Webhook" : "Create Webhook"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

function WebhookDeliveries({ webhookId }: { webhookId: string }) {
  const { data: deliveries = [], isLoading } = useQuery<WebhookDelivery[]>({
    queryKey: ["/api/webhooks", webhookId, "deliveries"],
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading deliveries...</p>;
  }

  if (deliveries.length === 0) {
    return <p className="text-sm text-muted-foreground">No deliveries yet</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Event</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Attempt</TableHead>
          <TableHead>Response</TableHead>
          <TableHead>Time</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {deliveries.map((delivery) => (
          <TableRow key={delivery.id}>
            <TableCell>
              <Badge variant="secondary">{delivery.eventType}</Badge>
            </TableCell>
            <TableCell>
              <Badge variant={delivery.status === "success" ? "default" : "destructive"}>
                {delivery.status}
              </Badge>
            </TableCell>
            <TableCell>{delivery.attempt}</TableCell>
            <TableCell>
              {delivery.responseStatus ? (
                <span className="font-mono text-sm">{delivery.responseStatus}</span>
              ) : (
                <span className="text-muted-foreground text-sm">
                  {delivery.errorMessage?.substring(0, 50)}
                </span>
              )}
            </TableCell>
            <TableCell className="text-sm text-muted-foreground">
              {formatDistanceToNow(new Date(delivery.createdAt), { addSuffix: true })}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
