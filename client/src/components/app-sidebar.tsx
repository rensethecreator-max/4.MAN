import { LayoutDashboard, Server, Globe, FolderKanban, Layers, FileText, Activity, Search, BarChart3, Shield, TrendingUp, Rss, LifeBuoy, Stethoscope, Key, Webhook, BookOpen, LogOut } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "wouter";
import { ThemeToggle } from "./theme-toggle";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";

const menuItems = [
  {
    title: "Dashboard",
    url: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Fleet Health",
    url: "/fleet-health",
    icon: BarChart3,
  },
  {
    title: "Engines",
    url: "/engines",
    icon: Server,
  },
  {
    title: "Domains",
    url: "/domains",
    icon: Globe,
  },
  {
    title: "Campaigns",
    url: "/campaigns",
    icon: FolderKanban,
  },
  {
    title: "Distribution",
    url: "/distribution",
    icon: Layers,
  },
  {
    title: "Content",
    url: "/content",
    icon: FileText,
  },
  {
    title: "Jobs",
    url: "/jobs",
    icon: Activity,
  },
  {
    title: "Indexing",
    url: "/indexing",
    icon: Search,
  },
  {
    title: "RSS Pings",
    url: "/rss-pings",
    icon: Rss,
  },
  {
    title: "Safety Checks",
    url: "/safety-checks",
    icon: Shield,
  },
  {
    title: "Patterns",
    url: "/patterns",
    icon: TrendingUp,
  },
  {
    title: "Diagnostics",
    url: "/diagnostics",
    icon: Stethoscope,
  },
  {
    title: "Support Hub",
    url: "/support-hub",
    icon: LifeBuoy,
  },
  {
    title: "API Keys",
    url: "/api-keys",
    icon: Key,
  },
  {
    title: "Webhooks",
    url: "/webhooks",
    icon: Webhook,
  },
  {
    title: "API Docs",
    url: "/api-docs",
    icon: BookOpen,
  },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const handleLogout = () => {
    // Clear all cached queries to prevent stale data
    queryClient.clear();
    // Redirect to logout endpoint
    window.location.href = "/api/logout";
  };

  return (
    <Sidebar data-testid="sidebar-main">
      <SidebarHeader className="border-b border-sidebar-border p-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <span className="text-sm font-bold text-primary-foreground">4M</span>
          </div>
          <div>
            <h2 className="text-base font-semibold text-sidebar-foreground">4.MAN</h2>
            <p className="text-xs text-muted-foreground">Authority Network</p>
          </div>
        </div>
      </SidebarHeader>
      
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => {
                const isActive = location === item.url;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive} data-testid={`link-${item.title.toLowerCase()}`}>
                      <Link href={item.url}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex flex-col gap-1">
              <div className="text-xs font-medium text-sidebar-foreground" data-testid="text-user-email">
                {user?.email || "Not logged in"}
              </div>
              <div className="text-xs text-muted-foreground">Admin Panel</div>
            </div>
            <ThemeToggle />
          </div>
          <Button 
            variant="outline" 
            size="sm"
            className="w-full justify-start"
            onClick={handleLogout}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Logout
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
