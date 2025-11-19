import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  MessageSquare, 
  Send, 
  AlertTriangle, 
  CheckCircle2, 
  Activity,
  TrendingUp,
  Wrench,
  AlertCircle,
  RefreshCw
} from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { DashboardStats } from "@shared/schema";

interface SupportConversation {
  id: number;
  sessionId: string;
  status: string;
  priority: string;
  createdAt: string;
}

interface SupportMessage {
  id: number;
  conversationId: number;
  role: string;
  content: string;
  createdAt: string;
}

interface DiagnosticIssue {
  id: number;
  issueType: string;
  severity: string;
  status: string;
  engineId: string | null;
  campaignId: string | null;
  description: string | null;
  autoRepairAttempted: boolean;
  detectedAt: string;
  resolvedAt: string | null;
}

export default function SupportHub() {
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messageInput, setMessageInput] = useState("");
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Create conversation on mount
  useEffect(() => {
    const createConversation = async () => {
      try {
        const response = await apiRequest(
          "POST",
          "/api/support/conversations"
        );
        const data: SupportConversation = await response.json();
        setConversationId(data.id);
      } catch (error) {
        console.error("Failed to create conversation:", error);
      }
    };

    createConversation();
  }, []);

  // Fetch messages
  const { data: messages, isLoading: messagesLoading } = useQuery<SupportMessage[]>({
    queryKey: ["/api/support/conversations", conversationId, "messages"],
    enabled: !!conversationId,
  });

  // Fetch diagnostic issues
  const { data: issues, isLoading: issuesLoading } = useQuery<DiagnosticIssue[]>({
    queryKey: ["/api/diagnostics/issues"],
  });

  // Fetch dashboard stats (refresh every 10 seconds)
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
    refetchInterval: 10000,
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (content: string) => {
      const response = await apiRequest(
        "POST",
        `/api/support/conversations/${conversationId}/messages`,
        { content }
      );
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ 
        queryKey: ["/api/support/conversations", conversationId, "messages"] 
      });
      setMessageInput("");
    },
  });

  // Repair issue mutation
  const repairIssueMutation = useMutation({
    mutationFn: async (issueId: number) => {
      const response = await apiRequest(
        "POST",
        `/api/diagnostics/issues/${issueId}/repair`
      );
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/diagnostics/issues"] });
    },
  });

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  const handleSendMessage = () => {
    if (!messageInput.trim() || !conversationId) return;
    sendMessageMutation.mutate(messageInput);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Calculate issue counts by severity
  const issueBySeverity = issues?.reduce((acc, issue) => {
    if (issue.status !== "resolved") {
      acc[issue.severity] = (acc[issue.severity] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>) || {};

  const criticalIssues = issues?.filter(i => i.severity === "critical" && i.status !== "resolved") || [];
  const highIssues = issues?.filter(i => i.severity === "high" && i.status !== "resolved") || [];

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical": return "text-status-busy";
      case "high": return "text-status-away";
      case "medium": return "text-chart-3";
      case "low": return "text-muted-foreground";
      default: return "text-muted-foreground";
    }
  };

  const getSeverityBadgeClass = (severity: string) => {
    switch (severity) {
      case "critical": return "bg-status-busy/10 text-status-busy";
      case "high": return "bg-status-away/10 text-status-away";
      case "medium": return "bg-chart-3/10 text-chart-3";
      case "low": return "bg-muted text-muted-foreground";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "resolved": return "bg-status-online/10 text-status-online";
      case "repairing": return "bg-status-away/10 text-status-away";
      case "failed": return "bg-status-busy/10 text-status-busy";
      default: return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Support Hub</h1>
        <p className="text-sm text-muted-foreground mt-1">
          AI-powered support, diagnostics, and system monitoring
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - AI Support Chat (spans 2 cols on large screens) */}
        <div className="lg:col-span-2">
          <Card data-testid="card-ai-chat">
            <CardHeader className="border-b border-border">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-chart-1" />
                  <CardTitle className="text-lg font-semibold">AI Support Assistant</CardTitle>
                </div>
                {conversationId && (
                  <Badge variant="outline" className="text-xs">
                    Session Active
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {/* Messages Area */}
              <ScrollArea ref={scrollAreaRef} className="h-[500px] p-6" data-testid="scroll-chat-messages">
                {messagesLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex gap-3">
                        <Skeleton className="h-8 w-8 rounded-full" />
                        <div className="space-y-2 flex-1">
                          <Skeleton className="h-4 w-3/4" />
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : messages && messages.length > 0 ? (
                  <div className="space-y-4">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex gap-3 ${
                          message.role === "user" ? "justify-end" : "justify-start"
                        }`}
                        data-testid={`message-${message.id}`}
                      >
                        {message.role === "assistant" && (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary">
                            <MessageSquare className="h-4 w-4 text-primary-foreground" />
                          </div>
                        )}
                        <div
                          className={`rounded-md px-4 py-3 max-w-[80%] ${
                            message.role === "user"
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          }`}
                        >
                          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                          <p className="text-xs opacity-70 mt-1">
                            {new Date(message.createdAt).toLocaleTimeString()}
                          </p>
                        </div>
                        {message.role === "user" && (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                            <span className="text-sm font-medium">You</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center py-12">
                    <MessageSquare className="h-12 w-12 text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground">
                      Start a conversation with the AI Support Assistant
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Ask about campaigns, engines, diagnostics, or system health
                    </p>
                  </div>
                )}
              </ScrollArea>

              {/* Input Area */}
              <div className="border-t border-border p-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Ask me anything about your 4.MAN system..."
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={!conversationId || sendMessageMutation.isPending}
                    data-testid="input-chat-message"
                    className="flex-1"
                  />
                  <Button
                    onClick={handleSendMessage}
                    disabled={!messageInput.trim() || !conversationId || sendMessageMutation.isPending}
                    data-testid="button-send-message"
                    size="icon"
                  >
                    {sendMessageMutation.isPending ? (
                      <RefreshCw className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Alerts, Diagnostics, Stats */}
        <div className="space-y-6">
          {/* System Alerts */}
          <Card data-testid="card-system-alerts">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-status-busy" />
                <CardTitle className="text-base font-medium">Critical Alerts</CardTitle>
              </div>
              <Badge 
                variant="outline" 
                className={criticalIssues.length > 0 ? "bg-status-busy/10 text-status-busy" : ""}
              >
                {criticalIssues.length}
              </Badge>
            </CardHeader>
            <CardContent>
              {issuesLoading ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : criticalIssues.length > 0 || highIssues.length > 0 ? (
                <div className="space-y-3">
                  {[...criticalIssues, ...highIssues].slice(0, 5).map((issue) => (
                    <div
                      key={issue.id}
                      className="p-3 rounded-md bg-muted/50 space-y-2"
                      data-testid={`alert-${issue.id}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge className={getSeverityBadgeClass(issue.severity)} data-testid={`badge-severity-${issue.severity}`}>
                              {issue.severity}
                            </Badge>
                            <Badge className={getStatusBadgeClass(issue.status)} data-testid={`badge-status-${issue.status}`}>
                              {issue.status}
                            </Badge>
                          </div>
                          <p className="text-xs font-medium text-foreground">
                            {issue.issueType.replace(/_/g, " ")}
                          </p>
                          {issue.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                              {issue.description}
                            </p>
                          )}
                        </div>
                      </div>
                      {issue.status !== "resolved" && issue.status !== "repairing" && (
                        <Button
                          size="sm"
                          onClick={() => repairIssueMutation.mutate(issue.id)}
                          disabled={repairIssueMutation.isPending}
                          className="w-full"
                          data-testid={`button-repair-${issue.id}`}
                        >
                          <Wrench className="h-3 w-3 mr-1" />
                          Auto-Repair
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-8 w-8 text-status-online mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground">No critical alerts</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Diagnostics Overview */}
          <Card data-testid="card-diagnostics">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-chart-2" />
                <CardTitle className="text-base font-medium">Diagnostics</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {issuesLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-status-busy" />
                      <span className="text-sm font-medium">Critical</span>
                    </div>
                    <span className="text-lg font-bold text-status-busy">
                      {issueBySeverity.critical || 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-status-away" />
                      <span className="text-sm font-medium">High</span>
                    </div>
                    <span className="text-lg font-bold text-status-away">
                      {issueBySeverity.high || 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-chart-3" />
                      <span className="text-sm font-medium">Medium</span>
                    </div>
                    <span className="text-lg font-bold text-chart-3">
                      {issueBySeverity.medium || 0}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card data-testid="card-quick-stats">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-chart-1" />
                <CardTitle className="text-base font-medium">System Health</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : stats ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                    <span className="text-sm text-muted-foreground">Active Engines</span>
                    <span className="text-lg font-bold" data-testid="text-active-engines">
                      {stats.activeEngines}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                    <span className="text-sm text-muted-foreground">Active Campaigns</span>
                    <span className="text-lg font-bold" data-testid="text-active-campaigns">
                      {stats.activeCampaigns}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                    <span className="text-sm text-muted-foreground">Posts Today</span>
                    <span className="text-lg font-bold" data-testid="text-posts-today">
                      {stats.postsToday}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
                    <span className="text-sm text-muted-foreground">Error Rate</span>
                    <span 
                      className={`text-lg font-bold ${
                        stats.errorRate > 10 ? "text-status-busy" : "text-status-online"
                      }`}
                      data-testid="text-error-rate"
                    >
                      {stats.errorRate.toFixed(1)}%
                    </span>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-xs text-muted-foreground">No stats available</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
