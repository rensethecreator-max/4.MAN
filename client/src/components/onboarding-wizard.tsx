import { useState } from "react";
import { useLocation } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Rocket,
  MessageSquare,
  FileCode,
  Github,
  FileText,
  Globe,
  DollarSign,
  Zap,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  loadOnboardingProgress,
  markWelcomeSeen,
  markStepCompleted,
  getCompletionPercentage,
  type OnboardingProgress,
} from "@/lib/onboarding";

interface OnboardingWizardProps {
  open: boolean;
  onClose: () => void;
}

interface WizardStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  content: React.ReactNode;
  actionLabel: string;
  actionPath?: string;
  progressKey?: keyof OnboardingProgress["steps"];
  canSkip: boolean;
}

export default function OnboardingWizard({ open, onClose }: OnboardingWizardProps) {
  const [, setLocation] = useLocation();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [progress, setProgress] = useState(loadOnboardingProgress());

  const steps: WizardStep[] = [
    {
      id: "welcome",
      title: "Welcome to 4.MAN",
      description: "Your enterprise content distribution platform",
      icon: <Rocket className="h-8 w-8 text-primary" />,
      canSkip: false,
      actionLabel: "Get Started",
      content: (
        <div className="space-y-6">
          <div className="text-center">
            <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary/10 mb-4">
              <Rocket className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-2xl font-bold mb-2">Welcome to 4.MAN</h3>
            <p className="text-muted-foreground mb-6">
              The most powerful content distribution orchestration platform
            </p>
          </div>

          <Card className="border-primary/20">
            <CardContent className="pt-6">
              <div className="grid gap-4">
                <div className="flex items-start gap-3">
                  <Zap className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <h4 className="font-semibold mb-1">300K-750K Posts Per Day</h4>
                    <p className="text-sm text-muted-foreground">
                      Handle massive-scale content distribution across 50-100+ domains
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Globe className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <h4 className="font-semibold mb-1">5 Publishing Platforms</h4>
                    <p className="text-sm text-muted-foreground">
                      Telegraph, WordPress, GitHub Gist, Pastebin, and Netlify
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div>
                    <h4 className="font-semibold mb-1">Safety & Analytics Built-In</h4>
                    <p className="text-sm text-muted-foreground">
                      Risk scoring, pattern analysis, and automated health monitoring
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <p className="text-sm text-center text-muted-foreground">
            This guided tour will help you set up everything you need to get started.
            Let's build your content distribution empire!
          </p>
        </div>
      ),
    },
    {
      id: "telegraph",
      title: "Telegraph Publisher",
      description: "Set up anonymous content publishing",
      icon: <MessageSquare className="h-8 w-8 text-primary" />,
      canSkip: true,
      actionLabel: "Add Telegraph Engine",
      actionPath: "/engines",
      progressKey: "telegraph",
      content: (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <MessageSquare className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold">Telegraph Clone</h4>
              <p className="text-sm text-muted-foreground">Anonymous HTML publishing</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Perfect for anonymous blog posts and articles</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">No authentication required - just publish</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Inline images with automatic data URI conversion</p>
            </div>
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <p className="text-sm font-medium mb-2">What you'll need:</p>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Telegraph clone base URL (e.g., https://telegra.ph)</li>
                <li>• Optional: Access token (if required by your instance)</li>
              </ul>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground italic">
            Click "Add Telegraph Engine" to navigate to the Engines page where you can create a new Telegraph publisher.
          </p>
        </div>
      ),
    },
    {
      id: "wordpress",
      title: "WordPress Publisher",
      description: "Connect to WordPress sites via REST API",
      icon: <FileCode className="h-8 w-8 text-primary" />,
      canSkip: true,
      actionLabel: "Add WordPress Engine",
      actionPath: "/engines",
      progressKey: "wordpress",
      content: (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <FileCode className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold">WordPress</h4>
              <p className="text-sm text-muted-foreground">Professional blogging platform</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Publish to any WordPress site via REST API</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Support for categories, tags, and featured images</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Automatic draft or publish mode</p>
            </div>
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <p className="text-sm font-medium mb-2">What you'll need:</p>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• WordPress site URL (e.g., https://myblog.com)</li>
                <li>• Application password (from WordPress admin)</li>
                <li>• Your WordPress username</li>
              </ul>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground italic">
            Click "Add WordPress Engine" to set up your first WordPress connection.
          </p>
        </div>
      ),
    },
    {
      id: "githubGist",
      title: "GitHub Gist Publisher",
      description: "Host HTML content on GitHub",
      icon: <Github className="h-8 w-8 text-primary" />,
      canSkip: true,
      actionLabel: "Add GitHub Gist Engine",
      actionPath: "/engines",
      progressKey: "githubGist",
      content: (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <Github className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold">GitHub Gist</h4>
              <p className="text-sm text-muted-foreground">Developer-focused content hosting</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Host HTML gists with embedded styling</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Excellent for technical content and code samples</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Built-in version control and revision history</p>
            </div>
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <p className="text-sm font-medium mb-2">What you'll need:</p>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• GitHub Personal Access Token with 'gist' scope</li>
                <li>• Create token at github.com/settings/tokens</li>
              </ul>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground italic">
            Click "Add GitHub Gist Engine" to connect your GitHub account.
          </p>
        </div>
      ),
    },
    {
      id: "pastebin",
      title: "Pastebin Publisher",
      description: "Quick text paste distribution",
      icon: <FileText className="h-8 w-8 text-primary" />,
      canSkip: true,
      actionLabel: "Add Pastebin Engine",
      actionPath: "/engines",
      progressKey: "pastebin",
      content: (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <FileText className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold">Pastebin</h4>
              <p className="text-sm text-muted-foreground">Simple paste hosting</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Fast content distribution for plain text</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Public, unlisted, or private paste options</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Optional expiration and syntax highlighting</p>
            </div>
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <p className="text-sm font-medium mb-2">What you'll need:</p>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Pastebin API key (from pastebin.com/api)</li>
                <li>• Optional: Your Pastebin username</li>
              </ul>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground italic">
            Click "Add Pastebin Engine" to configure paste distribution.
          </p>
        </div>
      ),
    },
    {
      id: "netlify",
      title: "Netlify Publisher",
      description: "Deploy static sites automatically",
      icon: <Globe className="h-8 w-8 text-primary" />,
      canSkip: true,
      actionLabel: "Add Netlify Engine",
      actionPath: "/engines",
      progressKey: "netlify",
      content: (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <Globe className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold">Netlify</h4>
              <p className="text-sm text-muted-foreground">Static site deployment</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Deploy full static sites automatically</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Custom domains with automatic HTTPS</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Global CDN for ultra-fast content delivery</p>
            </div>
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <p className="text-sm font-medium mb-2">What you'll need:</p>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Netlify Personal Access Token</li>
                <li>• Create token at app.netlify.com/user/applications</li>
              </ul>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground italic">
            Click "Add Netlify Engine" to enable static site deployments.
          </p>
        </div>
      ),
    },
    {
      id: "domains",
      title: "Domain Assignment",
      description: "Connect your custom domains",
      icon: <Globe className="h-8 w-8 text-primary" />,
      canSkip: true,
      actionLabel: "Manage Domains",
      actionPath: "/domains",
      progressKey: "domains",
      content: (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <Globe className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold">Domain Management</h4>
              <p className="text-sm text-muted-foreground">Assign domains to engines</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Assign multiple domains to each publisher</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Track domain health and risk scores</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Bulk domain assignment for rapid scaling</p>
            </div>
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <p className="text-sm font-medium mb-2">Best practices:</p>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>• Start with 5-10 domains per engine</li>
                <li>• Monitor domain risk scores</li>
                <li>• Use bulk import for large domain lists</li>
              </ul>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground italic">
            Click "Manage Domains" to add and assign your domains.
          </p>
        </div>
      ),
    },
    {
      id: "firstCampaign",
      title: "Your First Campaign",
      description: "Launch your content distribution",
      icon: <Rocket className="h-8 w-8 text-primary" />,
      canSkip: true,
      actionLabel: "Create Campaign",
      actionPath: "/campaigns",
      progressKey: "firstCampaign",
      content: (
        <div className="space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 rounded-lg bg-primary/10">
              <Rocket className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h4 className="font-semibold">Campaign Creation</h4>
              <p className="text-sm text-muted-foreground">Orchestrate mass content distribution</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Upload content and distribute to all engines</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Automatic round-robin engine assignment</p>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm">Real-time progress tracking and analytics</p>
            </div>
          </div>

          <Card className="bg-muted/50">
            <CardContent className="pt-4">
              <p className="text-sm font-medium mb-2">Quick start:</p>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li>1. Create a campaign with a name and target URL</li>
                <li>2. Add content items (titles + HTML bodies)</li>
                <li>3. Click "Publish All" to start distribution</li>
              </ul>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground italic">
            Click "Create Campaign" to launch your first content distribution campaign!
          </p>
        </div>
      ),
    },
    {
      id: "complete",
      title: "You're All Set!",
      description: "Start building your content empire",
      icon: <CheckCircle2 className="h-8 w-8 text-primary" />,
      canSkip: false,
      actionLabel: "Go to Dashboard",
      actionPath: "/dashboard",
      content: (
        <div className="space-y-6">
          <div className="text-center">
            <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary/10 mb-4">
              <CheckCircle2 className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-2xl font-bold mb-2">Setup Complete!</h3>
            <p className="text-muted-foreground mb-6">
              You're ready to start distributing content at scale
            </p>
          </div>

          <Card className="border-primary/20">
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Your Progress</span>
                    <Badge variant="outline">{getCompletionPercentage(progress)}% Complete</Badge>
                  </div>
                  <Progress value={getCompletionPercentage(progress)} className="h-2" />
                </div>

                <div className="grid gap-2 text-sm">
                  {progress.steps.telegraph && (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>Telegraph Publisher Configured</span>
                    </div>
                  )}
                  {progress.steps.wordpress && (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>WordPress Publisher Configured</span>
                    </div>
                  )}
                  {progress.steps.githubGist && (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>GitHub Gist Publisher Configured</span>
                    </div>
                  )}
                  {progress.steps.pastebin && (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>Pastebin Publisher Configured</span>
                    </div>
                  )}
                  {progress.steps.netlify && (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>Netlify Publisher Configured</span>
                    </div>
                  )}
                  {progress.steps.domains && (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>Domains Assigned</span>
                    </div>
                  )}
                  {progress.steps.firstCampaign && (
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-primary" />
                      <span>First Campaign Created</span>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-2">
              Need help? Use the AI Support chat in the bottom-right corner anytime!
            </p>
            <p className="text-xs text-muted-foreground">
              You can replay this tour anytime from your profile settings.
            </p>
          </div>
        </div>
      ),
    },
  ];

  const currentStep = steps[currentStepIndex];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === steps.length - 1;

  const handleNext = () => {
    if (currentStepIndex === 0) {
      markWelcomeSeen();
    }

    if (isLastStep) {
      onClose();
      setLocation("/dashboard");
    } else {
      setCurrentStepIndex(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (!isFirstStep) {
      setCurrentStepIndex(prev => prev - 1);
    }
  };

  const handleAction = () => {
    // Mark step as completed if it has a progress key
    if (currentStep.progressKey) {
      markStepCompleted(currentStep.progressKey);
      setProgress(loadOnboardingProgress());
    }

    // Navigate to the action path
    if (currentStep.actionPath) {
      onClose();
      setLocation(currentStep.actionPath);
    } else {
      handleNext();
    }
  };

  const handleSkip = () => {
    handleNext();
  };

  const handleClose = () => {
    if (currentStepIndex === 0) {
      markWelcomeSeen();
    }
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {currentStep.icon}
              <div>
                <DialogTitle>{currentStep.title}</DialogTitle>
                <DialogDescription>{currentStep.description}</DialogDescription>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleClose}
              data-testid="button-close-onboarding"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Progress Indicator */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-muted-foreground">
                Step {currentStepIndex + 1} of {steps.length}
              </span>
              <span className="text-sm font-medium">
                {Math.round(((currentStepIndex + 1) / steps.length) * 100)}%
              </span>
            </div>
            <Progress value={((currentStepIndex + 1) / steps.length) * 100} className="h-2" />
          </div>
        </DialogHeader>

        <div className="py-4" data-testid={`onboarding-step-${currentStep.id}`}>
          {currentStep.content}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <div className="flex items-center gap-2 flex-1">
            {!isFirstStep && (
              <Button
                variant="outline"
                onClick={handleBack}
                data-testid="button-onboarding-back"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
            )}

            {currentStep.canSkip && !isLastStep && (
              <Button
                variant="ghost"
                onClick={handleSkip}
                data-testid="button-onboarding-skip"
              >
                Skip
              </Button>
            )}
          </div>

          <Button
            onClick={handleAction}
            data-testid={`button-onboarding-${isLastStep ? 'finish' : 'action'}`}
          >
            {currentStep.actionLabel}
            {!isLastStep && <ArrowRight className="h-4 w-4 ml-2" />}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
