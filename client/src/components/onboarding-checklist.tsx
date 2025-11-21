import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Circle,
  MessageSquare,
  FileCode,
  Github,
  FileText,
  Globe,
  Rocket,
  PlayCircle,
  RotateCcw,
} from "lucide-react";
import {
  loadOnboardingProgress,
  getOnboardingSteps,
  getCompletionPercentage,
  resetOnboardingProgress,
  type OnboardingProgress,
} from "@/lib/onboarding";
import OnboardingWizard from "./onboarding-wizard";

interface OnboardingChecklistProps {
  compact?: boolean;
}

export default function OnboardingChecklist({ compact = false }: OnboardingChecklistProps) {
  const [, setLocation] = useLocation();
  const [progress, setProgress] = useState<OnboardingProgress>(loadOnboardingProgress());
  const [showWizard, setShowWizard] = useState(false);

  const steps = getOnboardingSteps(progress);
  const completionPercentage = getCompletionPercentage(progress);
  const isComplete = progress.hasCompletedOnboarding;

  // Refresh progress when component mounts or wizard closes
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(loadOnboardingProgress());
    }, 2000); // Check every 2 seconds for updates

    return () => clearInterval(interval);
  }, []);

  const handleReplayTour = () => {
    resetOnboardingProgress();
    setProgress(loadOnboardingProgress());
    setShowWizard(true);
  };

  const getStepIcon = (stepId: string, completed: boolean) => {
    const iconProps = { className: `h-4 w-4 ${completed ? 'text-primary' : 'text-muted-foreground'}` };
    
    switch (stepId) {
      case "telegraph":
        return <MessageSquare {...iconProps} />;
      case "wordpress":
        return <FileCode {...iconProps} />;
      case "githubGist":
        return <Github {...iconProps} />;
      case "pastebin":
        return <FileText {...iconProps} />;
      case "netlify":
        return <Globe {...iconProps} />;
      case "domains":
        return <Globe {...iconProps} />;
      case "firstCampaign":
        return <Rocket {...iconProps} />;
      default:
        return completed ? <CheckCircle2 {...iconProps} /> : <Circle {...iconProps} />;
    }
  };

  const getStepPath = (stepId: string): string => {
    switch (stepId) {
      case "telegraph":
      case "wordpress":
      case "githubGist":
      case "pastebin":
      case "netlify":
        return "/engines";
      case "domains":
        return "/domains";
      case "firstCampaign":
        return "/campaigns";
      default:
        return "/dashboard";
    }
  };

  if (compact) {
    return (
      <>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Getting Started</CardTitle>
                <CardDescription className="text-sm">
                  {isComplete ? "Setup complete!" : "Complete your platform setup"}
                </CardDescription>
              </div>
              {isComplete ? (
                <Badge variant="outline" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  Complete
                </Badge>
              ) : (
                <Badge variant="outline">{completionPercentage}%</Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Progress value={completionPercentage} className="h-2" />
            
            <div className="flex gap-2">
              {!isComplete && (
                <Button
                  size="sm"
                  onClick={() => setShowWizard(true)}
                  className="flex-1"
                  data-testid="button-start-onboarding"
                >
                  <PlayCircle className="h-4 w-4 mr-2" />
                  {progress.hasSeenWelcome ? "Continue Tour" : "Start Tour"}
                </Button>
              )}
              {isComplete && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleReplayTour}
                  className="flex-1"
                  data-testid="button-replay-onboarding"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Replay Tour
                </Button>
              )}
            </div>

            {!isComplete && (
              <div className="space-y-1">
                {steps.filter(step => !step.completed).slice(0, 3).map(step => (
                  <div
                    key={step.id}
                    className="flex items-center gap-2 text-sm text-muted-foreground"
                  >
                    {getStepIcon(step.id, step.completed)}
                    <span className="line-clamp-1">{step.title}</span>
                  </div>
                ))}
                {steps.filter(step => !step.completed).length > 3 && (
                  <p className="text-xs text-muted-foreground pl-6">
                    +{steps.filter(step => !step.completed).length - 3} more steps
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <OnboardingWizard
          open={showWizard}
          onClose={() => {
            setShowWizard(false);
            setProgress(loadOnboardingProgress());
          }}
        />
      </>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Platform Setup Checklist</CardTitle>
              <CardDescription>
                Complete these steps to unlock the full power of 4.MAN
              </CardDescription>
            </div>
            {isComplete ? (
              <Badge className="gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                All Set!
              </Badge>
            ) : (
              <Badge variant="outline">{completionPercentage}% Complete</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">Overall Progress</span>
              <span className="text-sm text-muted-foreground">{completionPercentage}%</span>
            </div>
            <Progress value={completionPercentage} className="h-2" />
          </div>

          <div className="space-y-2">
            {steps.map((step) => (
              <div
                key={step.id}
                className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
                  step.completed ? "bg-muted/30 border-primary/20" : "bg-background border-border hover-elevate"
                }`}
                data-testid={`checklist-step-${step.id}`}
              >
                <div className="mt-0.5">
                  {step.completed ? (
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className={`font-medium ${step.completed ? "text-muted-foreground" : ""}`}>
                        {step.title}
                      </h4>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {step.description}
                      </p>
                    </div>
                    {step.completed && (
                      <Badge variant="outline" className="flex-shrink-0">
                        Done
                      </Badge>
                    )}
                  </div>

                  {!step.completed && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-2"
                      onClick={() => setLocation(getStepPath(step.id))}
                      data-testid={`button-complete-${step.id}`}
                    >
                      {getStepIcon(step.id, false)}
                      <span className="ml-2">Configure Now</span>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-4 border-t">
            <Button
              onClick={() => setShowWizard(true)}
              className="flex-1"
              data-testid="button-guided-tour"
            >
              <PlayCircle className="h-4 w-4 mr-2" />
              {progress.hasSeenWelcome ? "Resume Guided Tour" : "Start Guided Tour"}
            </Button>
            
            {isComplete && (
              <Button
                variant="outline"
                onClick={handleReplayTour}
                data-testid="button-replay-tour"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Replay Tour
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <OnboardingWizard
        open={showWizard}
        onClose={() => {
          setShowWizard(false);
          setProgress(loadOnboardingProgress());
        }}
      />
    </>
  );
}
