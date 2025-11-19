import { openai, AI_MODEL } from '../support/openai-client';
import { COPILOT_SYSTEM_PROMPT } from './system-prompt';
import { storage } from '../storage';

export async function analyzeCampaign(campaignId: string) {
  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) {
    throw new Error(`Campaign ${campaignId} not found`);
  }

  const contentItems = await storage.getContentItemsByCampaign(campaignId);
  const jobs = await storage.getJobsForCampaign(campaignId);
  const safetyChecks = await storage.getSafetyChecksForCampaign(campaignId);
  const patterns = await storage.getPatternsByCampaign(campaignId);

  const successRate = jobs.length > 0 
    ? (jobs.filter(j => j.status === 'success').length / jobs.length * 100).toFixed(1)
    : '0';
  
  const failedChecksCount = safetyChecks.filter(c => !c.passed).length;
  const passRate = safetyChecks.length > 0
    ? ((safetyChecks.length - failedChecksCount) / safetyChecks.length * 100).toFixed(1)
    : '100';

  const hasAnomalies = patterns.some(p => p.anomalyScore > 50);

  const analysisData = {
    campaign: {
      id: campaign.id,
      name: campaign.name,
      status: campaign.status,
      totalItems: campaign.totalItems,
      completedItems: campaign.completedItems,
      failedItems: campaign.failedItems,
      completionRate: campaign.totalItems > 0 
        ? (campaign.completedItems / campaign.totalItems * 100).toFixed(1) + '%'
        : '0%',
    },
    publishing: {
      totalJobs: jobs.length,
      successRate: successRate + '%',
      failedJobs: jobs.filter(j => j.status === 'failed').length,
      commonErrors: getCommonErrors(jobs),
    },
    safety: {
      totalChecks: safetyChecks.length,
      failedChecks: failedChecksCount,
      passRate: passRate + '%',
      highSeverityIssues: safetyChecks.filter(c => c.severity === 'high' && !c.passed).length,
    },
    patterns: {
      totalPatterns: patterns.length,
      anomalousPatterns: patterns.filter(p => p.anomalyScore > 50).length,
      hasAnomalies,
    },
  };

  const response = await openai.chat.completions.create({
    model: AI_MODEL,
    messages: [
      { role: 'system', content: COPILOT_SYSTEM_PROMPT },
      { 
        role: 'user', 
        content: `Analyze this campaign and provide recommendations:\n\n${JSON.stringify(analysisData, null, 2)}`
      },
    ],
    response_format: { type: 'json_object' },
  });

  const analysis = JSON.parse(response.choices[0].message.content || '{}');

  const savedAnalysis = await storage.createCopilotAnalysis({
    campaignId,
    analysisType: 'campaign_health',
    insights: analysis.insights || [],
    recommendations: analysis.recommendations || [],
    metrics: analysisData,
    score: analysis.score || 50,
    priority: analysis.score < 40 ? 'high' : analysis.score < 70 ? 'normal' : 'low',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return savedAnalysis;
}

function getCommonErrors(jobs: any[]) {
  const errorMap = new Map<string, number>();
  
  jobs.filter(j => j.status === 'failed' && j.errorMessage).forEach(j => {
    const error = j.errorMessage.substring(0, 100);
    errorMap.set(error, (errorMap.get(error) || 0) + 1);
  });

  return Array.from(errorMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([error, count]) => ({ error, count }));
}
