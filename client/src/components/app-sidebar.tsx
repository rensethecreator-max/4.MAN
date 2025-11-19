import { LayoutDashboard, Server, Globe, FolderKanban, FileText, Activity, Search, BarChart3, Shield, TrendingUp, Rss, LifeBuoy, Stethoscope } from "lucide-react";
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
];

export function AppSidebar() {
  const [location] = useLocation();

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
        <div className="flex items-center justify-between">
          <div className="text-xs text-muted-foreground">Admin Panel</div>
          <ThemeToggle />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
