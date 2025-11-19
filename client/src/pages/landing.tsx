import { Button } from "@/components/ui/button";
import { Server, Globe, Zap, Shield, TrendingUp } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted">
      <div className="max-w-4xl mx-auto px-8 text-center">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-primary">
            <span className="text-2xl font-bold text-primary-foreground">4M</span>
          </div>
        </div>
        
        <h1 className="text-5xl font-bold tracking-tight mb-4" data-testid="text-title">
          4.MAN
        </h1>
        
        <p className="text-xl text-muted-foreground mb-12" data-testid="text-tagline">
          Enterprise Content Distribution Control Panel
        </p>
        
        <div className="mb-12">
          <Button
            size="lg"
            onClick={() => window.location.href = "/api/login"}
            data-testid="button-login"
          >
            Login to Dashboard
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-16">
          <div className="flex flex-col items-center gap-3 p-6" data-testid="feature-publishers">
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
              <Server className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-sm font-medium">5 Publisher Types</h3>
            <p className="text-xs text-muted-foreground">
              WordPress, Telegraph, GitHub Gist, Paste Sites, Static Sites
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 p-6" data-testid="feature-fleet">
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
              <Globe className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-sm font-medium">Fleet Management</h3>
            <p className="text-xs text-muted-foreground">
              Manage 50-100+ publishing engines with domain assignment
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 p-6" data-testid="feature-ai">
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
              <Zap className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-sm font-medium">AI Support</h3>
            <p className="text-xs text-muted-foreground">
              Intelligent campaign analysis and automated support chat
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 p-6" data-testid="feature-diagnostics">
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-sm font-medium">Diagnostics</h3>
            <p className="text-xs text-muted-foreground">
              Auto-detect and repair issues across your publishing fleet
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 p-6" data-testid="feature-indexing">
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
              <TrendingUp className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-sm font-medium">Indexing & RSS</h3>
            <p className="text-xs text-muted-foreground">
              IndexNow integration and automatic RSS ping services
            </p>
          </div>

          <div className="flex flex-col items-center gap-3 p-6" data-testid="feature-analytics">
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-primary/10">
              <TrendingUp className="h-6 w-6 text-primary" />
            </div>
            <h3 className="text-sm font-medium">Pattern Analytics</h3>
            <p className="text-xs text-muted-foreground">
              Track performance patterns and optimize campaigns
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
