import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import FloatingChat from "@/components/floating-chat";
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
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/engines" component={Engines} />
      <Route path="/domains" component={Domains} />
      <Route path="/campaigns" component={Campaigns} />
      <Route path="/content" component={ContentItems} />
      <Route path="/jobs" component={Jobs} />
      <Route path="/indexing" component={Indexing} />
      <Route path="/rss-pings" component={RssPings} />
      <Route path="/fleet-health" component={FleetHealth} />
      <Route path="/safety-checks" component={SafetyChecks} />
      <Route path="/patterns" component={Patterns} />
      <Route path="/diagnostics" component={Diagnostics} />
      <Route path="/support-hub" component={SupportHub} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <SidebarProvider style={sidebarStyle as React.CSSProperties}>
            <div className="flex h-screen w-full">
              <AppSidebar />
              <div className="flex flex-col flex-1 overflow-hidden">
                <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-background">
                  <SidebarTrigger data-testid="button-sidebar-toggle" />
                </header>
                <main className="flex-1 overflow-y-auto">
                  <div className="max-w-7xl mx-auto px-8 py-8">
                    <Router />
                  </div>
                </main>
              </div>
            </div>
          </SidebarProvider>
          <FloatingChat />
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
