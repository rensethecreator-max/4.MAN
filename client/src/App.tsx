import { useState, useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import FloatingChat from "@/components/floating-chat";
import OnboardingWizard from "@/components/onboarding-wizard";
import { useAuth } from "@/hooks/useAuth";
import { shouldShowOnboarding } from "@/lib/onboarding";
import Landing from "@/pages/landing";
import Dashboard from "@/pages/dashboard";
import Engines from "@/pages/engines";
import Domains from "@/pages/domains";
import Campaigns from "@/pages/campaigns";
import ContentItems from "@/pages/content-items";
import Jobs from "@/pages/jobs";
import Indexing from "@/pages/indexing";
import RssPings from "@/pages/rss-pings";
import FleetHealth from "@/pages/fleet-health";
import SafetyChecks from "@/pages/safety-checks";
import Patterns from "@/pages/patterns";
import SupportHub from "@/pages/support-hub";
import Diagnostics from "@/pages/diagnostics";
import ApiKeys from "@/pages/api-keys";
import Webhooks from "@/pages/webhooks";
import ApiDocsPage from "@/pages/api-docs";
import DistributionTemplates from "@/pages/distribution-templates";
import NotFound from "@/pages/not-found";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Auto-launch onboarding on first visit (after authentication loads)
  useEffect(() => {
    if (isAuthenticated && !isLoading && shouldShowOnboarding()) {
      // Small delay to ensure UI is fully loaded
      setTimeout(() => {
        setShowOnboarding(true);
      }, 500);
    }
  }, [isAuthenticated, isLoading]);
  
  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background" data-testid="loading-state">
        <div className="text-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <span className="text-muted-foreground">Loading...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/" component={Landing} />
        <Route component={NotFound} />
      </Switch>
    );
  }

  // Only render dashboard layout when authenticated
  return (
    <SidebarProvider style={sidebarStyle as React.CSSProperties}>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
          </header>
          <main className="flex-1 overflow-y-auto">
            <div className="max-w-7xl mx-auto px-8 py-8">
              <Switch>
                <Route path="/" component={Dashboard} />
                <Route path="/dashboard" component={Dashboard} />
                <Route path="/engines" component={Engines} />
                <Route path="/domains" component={Domains} />
                <Route path="/campaigns" component={Campaigns} />
                <Route path="/distribution" component={DistributionTemplates} />
                <Route path="/content" component={ContentItems} />
                <Route path="/jobs" component={Jobs} />
                <Route path="/indexing" component={Indexing} />
                <Route path="/rss-pings" component={RssPings} />
                <Route path="/fleet-health" component={FleetHealth} />
                <Route path="/safety-checks" component={SafetyChecks} />
                <Route path="/patterns" component={Patterns} />
                <Route path="/diagnostics" component={Diagnostics} />
                <Route path="/support-hub" component={SupportHub} />
                <Route path="/api-keys" component={ApiKeys} />
                <Route path="/webhooks" component={Webhooks} />
                <Route path="/api-docs" component={ApiDocsPage} />
                <Route component={NotFound} />
              </Switch>
            </div>
          </main>
        </div>
      </div>
      <FloatingChat />
      <OnboardingWizard open={showOnboarding} onClose={() => setShowOnboarding(false)} />
    </SidebarProvider>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
