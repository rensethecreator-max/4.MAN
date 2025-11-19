import { storage } from '../storage';
import type { InsertRepairAction } from '@shared/schema';

export async function repair(issueType: string, issueId: number, engineId?: string, campaignId?: string) {
  const actions: InsertRepairAction[] = [];

  switch (issueType) {
    case 'RATE_LIMIT':
      if (engineId) {
        await storage.updateEngine(engineId, { isActive: false });
        actions.push({
          issueId,
          actionType: 'RETRY_BACKOFF',
          status: 'success',
          details: { engineId, duration: '1 hour' },
          result: `Engine ${engineId} paused for 1 hour to avoid further rate limits`,
        });
        
        actions.push({
          issueId,
          actionType: 'REDUCE_RATE',
          status: 'pending',
          details: { engineId, scheduleAt: new Date(Date.now() + 60 * 60 * 1000) },
          result: `Engine ${engineId} scheduled to re-enable in 1 hour`,
        });
      }
      break;

    case 'HIGH_FAILURE_RATE':
      if (engineId) {
        await storage.updateEngine(engineId, { isActive: false });
        actions.push({
          issueId,
          actionType: 'SWITCH_ENGINE',
          status: 'success',
          details: { engineId, reason: 'high_failure_rate' },
          result: `Engine ${engineId} paused due to high failure rate. Manual review required.`,
        });
      }
      break;

    case 'STUCK_CAMPAIGN':
      if (campaignId) {
        const jobs = await storage.getJobsForCampaign(campaignId);
        const failedJobs = jobs.filter(j => j.status === 'failed');
        
        actions.push({
          issueId,
          actionType: 'RETRY_BACKOFF',
          status: 'success',
          details: { campaignId, failedCount: failedJobs.length },
          result: `Analyzed ${failedJobs.length} failed jobs for campaign ${campaignId}`,
        });
      }
      break;
  }

  const createdActions = [];
  for (const action of actions) {
    const created = await storage.createRepairAction(action);
    createdActions.push(created);
  }

  return createdActions;
}
