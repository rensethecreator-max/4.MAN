import type { ChatCompletionTool } from 'openai/resources/chat/completions';
import { storage } from '../storage';

export const supportTools: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'fetchEngineStats',
      description: 'Get statistics and performance data for engines. Can fetch all engines or a specific engine by ID.',
      parameters: {
        type: 'object',
        properties: {
          engineId: { 
            type: 'string', 
            description: 'Optional specific engine ID to fetch detailed stats for' 
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getCampaignDetails',
      description: 'Get detailed information about a specific campaign including content items and publish jobs',
      parameters: {
        type: 'object',
        properties: {
          campaignId: { type: 'string', description: 'Campaign ID to fetch details for' },
        },
        required: ['campaignId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getRecentJobs',
      description: 'Get recent publishing jobs with optional filtering by status',
      parameters: {
        type: 'object',
        properties: {
          limit: { 
            type: 'number', 
            description: 'Number of jobs to fetch (default 20, max 100)' 
          },
          status: { 
            type: 'string', 
            enum: ['queued', 'processing', 'success', 'failed'], 
            description: 'Filter by job status' 
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getDiagnosticIssues',
      description: 'Get detected diagnostic issues with optional filtering by severity and status',
      parameters: {
        type: 'object',
        properties: {
          severity: { 
            type: 'string', 
            enum: ['low', 'medium', 'high', 'critical'],
            description: 'Filter by issue severity' 
          },
          status: { 
            type: 'string', 
            enum: ['detected', 'analyzing', 'repairing', 'resolved', 'failed'],
            description: 'Filter by issue status' 
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getPatternAnalysis',
      description: 'View publishing patterns and anomalies across engines and campaigns',
      parameters: {
        type: 'object',
        properties: {
          timeWindow: { 
            type: 'string', 
            enum: ['hourly', 'daily', 'weekly'],
            description: 'Time window for pattern analysis' 
          },
          patternType: { 
            type: 'string', 
            enum: ['burst', 'steady', 'random', 'suspicious'],
            description: 'Type of pattern to analyze' 
          },
          limit: {
            type: 'number',
            description: 'Number of patterns to return (default 50)'
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getSafetyChecks',
      description: 'Get content validation and safety check results',
      parameters: {
        type: 'object',
        properties: {
          severity: { 
            type: 'string', 
            enum: ['low', 'medium', 'high'],
            description: 'Filter by check severity' 
          },
          checkType: { 
            type: 'string', 
            enum: ['duplicate_content', 'excessive_links', 'keyword_stuffing', 'short_content', 'long_content', 'all_caps_title', 'bulk_campaign'],
            description: 'Filter by check type' 
          },
          passed: {
            type: 'boolean',
            description: 'Filter by whether check passed (true) or failed (false)'
          },
          limit: {
            type: 'number',
            description: 'Number of checks to return (default 50)'
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getSystemAlerts',
      description: 'View critical system notifications and alerts',
      parameters: {
        type: 'object',
        properties: {
          severity: { 
            type: 'string', 
            enum: ['low', 'medium', 'high', 'critical'],
            description: 'Filter by alert severity' 
          },
          alertType: { 
            type: 'string', 
            enum: ['HIGH_FAILURE_RATE', 'RATE_LIMIT_REACHED', 'ENGINE_DOWN', 'BUDGET_WARNING'],
            description: 'Filter by alert type' 
          },
          acknowledged: {
            type: 'boolean',
            description: 'Filter by acknowledgment status'
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getFleetHealth',
      description: 'Get overall fleet health metrics including engine status and performance',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'getDashboardStats',
      description: 'Get dashboard statistics including posts today, active engines, error rates',
      parameters: {
        type: 'object',
        properties: {},
      },
    },
  },
];

// Tool execution handler
export async function executeToolCall(toolName: string, args: any): Promise<any> {
  try {
    switch (toolName) {
      case 'fetchEngineStats':
        if (args.engineId) {
          const engine = await storage.getEngine(args.engineId);
          if (!engine) {
            return { error: 'Engine not found', engineId: args.engineId };
          }
          // Get recent jobs for this engine
          const allJobs = await storage.getAllPublishJobs();
          const engineJobs = allJobs.filter(j => j.engineId === args.engineId).slice(0, 10);
          return { 
            engine, 
            recentJobs: engineJobs,
            summary: {
              name: engine.name,
              type: engine.type,
              isActive: engine.isActive,
              postsToday: engine.postsToday,
              maxDailyPosts: engine.maxDailyPosts,
              utilizationPercent: (engine.postsToday / engine.maxDailyPosts * 100).toFixed(1),
              errorCount: engine.errorCount,
              riskScore: engine.riskScore,
            }
          };
        } else {
          const engines = await storage.getAllEngines();
          return { 
            engines: engines.slice(0, 20),
            totalEngines: engines.length,
            summary: {
              total: engines.length,
              active: engines.filter(e => e.isActive).length,
              paused: engines.filter(e => !e.isActive).length,
              totalPostsToday: engines.reduce((sum, e) => sum + e.postsToday, 0),
              totalErrors: engines.reduce((sum, e) => sum + e.errorCount, 0),
            }
          };
        }
      
      case 'getCampaignDetails':
        const campaign = await storage.getCampaign(args.campaignId);
        if (!campaign) {
          return { error: 'Campaign not found', campaignId: args.campaignId };
        }
        const contentItems = await storage.getContentItemsByCampaign(args.campaignId);
        const allJobs = await storage.getAllPublishJobs();
        const campaignJobs = allJobs.filter(j => 
          contentItems.some(c => c.id === j.contentItemId)
        ).slice(0, 20);
        
        return { 
          campaign,
          contentItems: contentItems.slice(0, 10),
          contentCount: contentItems.length,
          jobs: campaignJobs,
          summary: {
            name: campaign.name,
            status: campaign.status,
            totalItems: campaign.totalItems,
            completedItems: campaign.completedItems,
            failedItems: campaign.failedItems,
            progressPercent: campaign.totalItems > 0 
              ? (campaign.completedItems / campaign.totalItems * 100).toFixed(1)
              : '0',
          }
        };
      
      case 'getRecentJobs':
        const limit = Math.min(args.limit || 20, 100);
        const jobs = await storage.getRecentPublishJobs(limit);
        const filteredJobs = args.status 
          ? jobs.filter(j => j.status === args.status)
          : jobs;
        
        return { 
          jobs: filteredJobs,
          count: filteredJobs.length,
          summary: {
            total: filteredJobs.length,
            byStatus: {
              queued: filteredJobs.filter(j => j.status === 'queued').length,
              processing: filteredJobs.filter(j => j.status === 'processing').length,
              success: filteredJobs.filter(j => j.status === 'success').length,
              failed: filteredJobs.filter(j => j.status === 'failed').length,
            }
          }
        };
      
      case 'getDiagnosticIssues':
        // Get diagnostic issues from storage
        const issues = await storage.getDiagnosticIssues(args);
        return { 
          issues,
          count: issues.length,
          summary: {
            total: issues.length,
            bySeverity: {
              low: issues.filter(i => i.severity === 'low').length,
              medium: issues.filter(i => i.severity === 'medium').length,
              high: issues.filter(i => i.severity === 'high').length,
              critical: issues.filter(i => i.severity === 'critical').length,
            },
            byStatus: {
              detected: issues.filter(i => i.status === 'detected').length,
              analyzing: issues.filter(i => i.status === 'analyzing').length,
              repairing: issues.filter(i => i.status === 'repairing').length,
              resolved: issues.filter(i => i.status === 'resolved').length,
              failed: issues.filter(i => i.status === 'failed').length,
            }
          }
        };
      
      case 'getPatternAnalysis':
        const patterns = await storage.getAllPatterns(args);
        return {
          patterns,
          count: patterns.length,
          summary: {
            total: patterns.length,
            byType: {
              burst: patterns.filter(p => p.patternType === 'burst').length,
              steady: patterns.filter(p => p.patternType === 'steady').length,
              random: patterns.filter(p => p.patternType === 'random').length,
              suspicious: patterns.filter(p => p.patternType === 'suspicious').length,
            },
            anomalies: patterns.filter(p => p.anomalyScore > 70).length,
          }
        };
      
      case 'getSafetyChecks':
        const checks = await storage.getAllSafetyChecks(args);
        return {
          checks,
          count: checks.length,
          summary: {
            total: checks.length,
            passed: checks.filter(c => c.passed).length,
            failed: checks.filter(c => !c.passed).length,
            bySeverity: {
              low: checks.filter(c => c.severity === 'low').length,
              medium: checks.filter(c => c.severity === 'medium').length,
              high: checks.filter(c => c.severity === 'high').length,
            }
          }
        };
      
      case 'getSystemAlerts':
        const alerts = await storage.getSystemAlerts(args);
        return {
          alerts,
          count: alerts.length,
          summary: {
            total: alerts.length,
            unacknowledged: alerts.filter(a => !a.acknowledged).length,
            critical: alerts.filter(a => a.severity === 'critical').length,
            requiresAction: alerts.filter(a => a.actionRequired).length,
          }
        };
      
      case 'getFleetHealth':
        const health = await storage.getFleetHealthMetrics();
        return {
          fleetHealth: health,
          summary: {
            totalEngines: health.totalEngines.active + health.totalEngines.paused + health.totalEngines.disabled,
            activeEngines: health.totalEngines.active,
            todayPublishes: health.todayStats.totalPublishes,
            successRate: health.todayStats.successRate.toFixed(1) + '%',
            enginesNearLimit: health.engineHealth.approachingLimits.length,
            enginesWithFailures: health.engineHealth.recentFailures.length,
          }
        };
      
      case 'getDashboardStats':
        const stats = await storage.getDashboardStats();
        return {
          stats,
          summary: {
            postsToday: stats.postsToday,
            activeEngines: stats.activeEngines,
            errorRate: (stats.errorRate * 100).toFixed(1) + '%',
            activeCampaigns: stats.activeCampaigns,
            indexingSuccessRate: (stats.indexingSuccessRate * 100).toFixed(1) + '%',
          }
        };
      
      default:
        return { error: `Unknown tool: ${toolName}` };
    }
  } catch (error: any) {
    console.error(`Error executing tool ${toolName}:`, error);
    return { 
      error: `Failed to execute ${toolName}`, 
      message: error.message,
      details: error.stack 
    };
  }
}
