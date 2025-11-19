import { storage } from '../storage';

export interface DetectedIssue {
  issueType: 'RATE_LIMIT' | 'PROXY_TIMEOUT' | 'ENGINE_FAILURE' | 'PLATFORM_BLOCK' | 'HIGH_FAILURE_RATE' | 'STUCK_CAMPAIGN';
  severity: 'low' | 'medium' | 'high' | 'critical';
  engineId?: string;
  campaignId?: string;
  jobId?: string;
  description: string;
  logSnippet?: string;
}

export async function detectIssues(): Promise<DetectedIssue[]> {
  const issues: DetectedIssue[] = [];

  const recentJobs = await storage.getRecentPublishJobs(100);
  const rateLimitJobs = recentJobs.filter(j => 
    j.status === 'failed' && j.errorMessage?.includes('429')
  );
  
  if (rateLimitJobs.length > 5) {
    const engineIds = Array.from(new Set(rateLimitJobs.map(j => j.engineId).filter((id): id is string => id !== null)));
    for (const engineId of engineIds) {
      const engineRateLimitJobs = rateLimitJobs.filter(j => j.engineId === engineId);
      issues.push({
        issueType: 'RATE_LIMIT',
        severity: 'high',
        engineId,
        description: `Engine ${engineId} hit rate limits ${engineRateLimitJobs.length} times in last 100 jobs`,
        logSnippet: rateLimitJobs[0].errorMessage || '',
      });
    }
  }

  const engines = await storage.getAllEngines();
  for (const engine of engines.filter(e => e.isActive)) {
    const engineJobs = recentJobs.filter(j => j.engineId === engine.id);
    if (engineJobs.length > 10) {
      const failureRate = engineJobs.filter(j => j.status === 'failed').length / engineJobs.length;
      if (failureRate > 0.3) {
        issues.push({
          issueType: 'HIGH_FAILURE_RATE',
          severity: failureRate > 0.7 ? 'critical' : 'high',
          engineId: engine.id,
          description: `Engine ${engine.name} has ${(failureRate * 100).toFixed(1)}% failure rate`,
        });
      }
    }
  }

  const campaigns = await storage.getAllCampaigns();
  for (const campaign of campaigns.filter(c => c.status === 'running')) {
    if (campaign.startedAt) {
      const hoursSinceStart = (Date.now() - campaign.startedAt.getTime()) / (1000 * 60 * 60);
      const progressRate = campaign.totalItems > 0 ? campaign.completedItems / campaign.totalItems : 0;
      
      if (hoursSinceStart > 2 && progressRate < 0.1) {
        issues.push({
          issueType: 'STUCK_CAMPAIGN',
          severity: 'medium',
          campaignId: campaign.id,
          description: `Campaign "${campaign.name}" started ${hoursSinceStart.toFixed(1)}h ago but only ${(progressRate * 100).toFixed(1)}% complete`,
        });
      }
    }
  }

  return issues;
}
