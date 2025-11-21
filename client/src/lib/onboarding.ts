/**
 * Onboarding Progress Tracking System
 * Manages localStorage-based progress tracking for the platform onboarding experience
 */

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  skipped: boolean;
}

export interface OnboardingProgress {
  hasSeenWelcome: boolean;
  hasCompletedOnboarding: boolean;
  steps: {
    telegraph: boolean;
    wordpress: boolean;
    githubGist: boolean;
    pastebin: boolean;
    netlify: boolean;
    domains: boolean;
    firstCampaign: boolean;
  };
  lastUpdated: string;
  version: number; // For future schema migrations
}

const ONBOARDING_KEY = "4man_onboarding_progress";
const ONBOARDING_VERSION = 1;

/**
 * Get default onboarding progress
 */
export function getDefaultProgress(): OnboardingProgress {
  return {
    hasSeenWelcome: false,
    hasCompletedOnboarding: false,
    steps: {
      telegraph: false,
      wordpress: false,
      githubGist: false,
      pastebin: false,
      netlify: false,
      domains: false,
      firstCampaign: false,
    },
    lastUpdated: new Date().toISOString(),
    version: ONBOARDING_VERSION,
  };
}

/**
 * Load onboarding progress from localStorage
 */
export function loadOnboardingProgress(): OnboardingProgress {
  try {
    const stored = localStorage.getItem(ONBOARDING_KEY);
    if (!stored) {
      return getDefaultProgress();
    }

    const progress = JSON.parse(stored) as OnboardingProgress;
    
    // Handle version migrations if needed
    if (progress.version !== ONBOARDING_VERSION) {
      return getDefaultProgress();
    }

    return progress;
  } catch (error) {
    console.error("Failed to load onboarding progress:", error);
    return getDefaultProgress();
  }
}

/**
 * Save onboarding progress to localStorage
 */
export function saveOnboardingProgress(progress: OnboardingProgress): void {
  try {
    progress.lastUpdated = new Date().toISOString();
    localStorage.setItem(ONBOARDING_KEY, JSON.stringify(progress));
  } catch (error) {
    console.error("Failed to save onboarding progress:", error);
  }
}

/**
 * Mark a specific step as completed
 */
export function markStepCompleted(stepId: keyof OnboardingProgress["steps"]): void {
  const progress = loadOnboardingProgress();
  progress.steps[stepId] = true;
  
  // Check if all steps are completed
  const allCompleted = Object.values(progress.steps).every(step => step === true);
  if (allCompleted) {
    progress.hasCompletedOnboarding = true;
  }
  
  saveOnboardingProgress(progress);
}

/**
 * Mark welcome screen as seen
 */
export function markWelcomeSeen(): void {
  const progress = loadOnboardingProgress();
  progress.hasSeenWelcome = true;
  saveOnboardingProgress(progress);
}

/**
 * Reset onboarding progress (for re-running the tour)
 */
export function resetOnboardingProgress(): void {
  localStorage.removeItem(ONBOARDING_KEY);
}

/**
 * Calculate completion percentage
 */
export function getCompletionPercentage(progress: OnboardingProgress): number {
  const steps = Object.values(progress.steps);
  const completedCount = steps.filter(step => step === true).length;
  return Math.round((completedCount / steps.length) * 100);
}

/**
 * Get onboarding steps as an array with completion status
 */
export function getOnboardingSteps(progress: OnboardingProgress): OnboardingStep[] {
  return [
    {
      id: "telegraph",
      title: "Telegraph Publisher",
      description: "Set up your first Telegraph clone engine for anonymous posting",
      completed: progress.steps.telegraph,
      skipped: false,
    },
    {
      id: "wordpress",
      title: "WordPress Publisher",
      description: "Connect WordPress sites via REST API for blog publishing",
      completed: progress.steps.wordpress,
      skipped: false,
    },
    {
      id: "githubGist",
      title: "GitHub Gist Publisher",
      description: "Set up GitHub Gist for code snippet and HTML hosting",
      completed: progress.steps.githubGist,
      skipped: false,
    },
    {
      id: "pastebin",
      title: "Pastebin Publisher",
      description: "Configure Pastebin for text paste distribution",
      completed: progress.steps.pastebin,
      skipped: false,
    },
    {
      id: "netlify",
      title: "Netlify Publisher",
      description: "Deploy static sites automatically with Netlify",
      completed: progress.steps.netlify,
      skipped: false,
    },
    {
      id: "domains",
      title: "Domain Assignment",
      description: "Assign custom domains to your publishing engines",
      completed: progress.steps.domains,
      skipped: false,
    },
    {
      id: "firstCampaign",
      title: "First Campaign",
      description: "Create and launch your first content distribution campaign",
      completed: progress.steps.firstCampaign,
      skipped: false,
    },
  ];
}

/**
 * Check if user should see onboarding
 */
export function shouldShowOnboarding(): boolean {
  const progress = loadOnboardingProgress();
  return !progress.hasSeenWelcome || !progress.hasCompletedOnboarding;
}
