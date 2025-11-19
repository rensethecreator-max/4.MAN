import type { PublishJob, PatternTimeWindow, PatternType } from "@shared/schema";

export interface PatternAnalysis {
  patternType: PatternType;
  anomalyScore: number;
  recommendations: string[];
  details: {
    jobCount: number;
    avgInterval?: number;
    timeDistribution?: {
      weekendJobs: number;
      weekdayJobs: number;
      nightJobs: number;
      dayJobs: number;
    };
    intervalStats?: {
      min: number;
      max: number;
      stdDev: number;
    };
  };
}

const BURST_THRESHOLD = 50; // jobs
const BURST_TIME_WINDOW = 10 * 60; // 10 minutes in seconds
const NIGHT_START = 0; // midnight
const NIGHT_END = 6; // 6am
const IDENTICAL_INTERVAL_THRESHOLD = 5; // seconds variation

/**
 * Analyze publishing patterns for an engine within a time window
 */
export async function analyzePublishingPattern(
  jobs: PublishJob[],
  timeWindow: PatternTimeWindow
): Promise<PatternAnalysis> {
  if (jobs.length === 0) {
    return {
      patternType: 'random',
      anomalyScore: 0,
      recommendations: [],
      details: { jobCount: 0 },
    };
  }

  const analysis: PatternAnalysis = {
    patternType: 'random',
    anomalyScore: 0,
    recommendations: [],
    details: {
      jobCount: jobs.length,
    },
  };

  // Sort jobs by creation time
  const sortedJobs = [...jobs].sort((a, b) => 
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  // Calculate intervals between consecutive jobs
  const intervals: number[] = [];
  for (let i = 1; i < sortedJobs.length; i++) {
    const prevTime = new Date(sortedJobs[i - 1].createdAt).getTime();
    const currTime = new Date(sortedJobs[i].createdAt).getTime();
    const intervalSeconds = (currTime - prevTime) / 1000;
    intervals.push(intervalSeconds);
  }

  // Calculate average interval
  if (intervals.length > 0) {
    const avgInterval = intervals.reduce((sum, val) => sum + val, 0) / intervals.length;
    analysis.details.avgInterval = Math.round(avgInterval);

    // Calculate standard deviation
    const variance = intervals.reduce((sum, val) => sum + Math.pow(val - avgInterval, 2), 0) / intervals.length;
    const stdDev = Math.sqrt(variance);
    
    analysis.details.intervalStats = {
      min: Math.round(Math.min(...intervals)),
      max: Math.round(Math.max(...intervals)),
      stdDev: Math.round(stdDev),
    };
  }

  // Analyze time distribution
  const timeDistribution = analyzeTimeDistribution(sortedJobs);
  analysis.details.timeDistribution = timeDistribution;

  // Detect pattern type and calculate anomaly score
  detectPatternType(analysis, sortedJobs, intervals, timeDistribution);
  
  // Generate recommendations based on pattern
  generateRecommendations(analysis);

  return analysis;
}

/**
 * Analyze time distribution of jobs (weekends, nights, etc.)
 */
function analyzeTimeDistribution(jobs: PublishJob[]) {
  let weekendJobs = 0;
  let weekdayJobs = 0;
  let nightJobs = 0;
  let dayJobs = 0;

  for (const job of jobs) {
    const date = new Date(job.createdAt);
    const dayOfWeek = date.getDay();
    const hour = date.getHours();

    // Weekend check (0 = Sunday, 6 = Saturday)
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendJobs++;
    } else {
      weekdayJobs++;
    }

    // Night check (12am - 6am)
    if (hour >= NIGHT_START && hour < NIGHT_END) {
      nightJobs++;
    } else {
      dayJobs++;
    }
  }

  return { weekendJobs, weekdayJobs, nightJobs, dayJobs };
}

/**
 * Detect pattern type and calculate anomaly score
 */
function detectPatternType(
  analysis: PatternAnalysis,
  jobs: PublishJob[],
  intervals: number[],
  timeDistribution: { weekendJobs: number; weekdayJobs: number; nightJobs: number; dayJobs: number }
) {
  let anomalyScore = 0;

  // Check for burst pattern: >50 jobs in <10 minutes
  if (jobs.length >= BURST_THRESHOLD) {
    const firstJob = new Date(jobs[0].createdAt);
    const lastJob = new Date(jobs[jobs.length - 1].createdAt);
    const totalTimeSeconds = (lastJob.getTime() - firstJob.getTime()) / 1000;

    if (totalTimeSeconds < BURST_TIME_WINDOW) {
      analysis.patternType = 'burst';
      anomalyScore += 40;
    }
  }

  // Check for identical intervals (bot-like behavior)
  if (intervals.length > 5) {
    const avgInterval = analysis.details.avgInterval || 0;
    const identicalCount = intervals.filter(interval => 
      Math.abs(interval - avgInterval) < IDENTICAL_INTERVAL_THRESHOLD
    ).length;

    const identicalRatio = identicalCount / intervals.length;
    if (identicalRatio > 0.8) {
      if (analysis.patternType !== 'burst') {
        analysis.patternType = 'suspicious';
      }
      anomalyScore += 30;
    } else if (identicalRatio > 0.5) {
      if (analysis.patternType === 'random') {
        analysis.patternType = 'steady';
      }
    }
  }

  // Check for same time daily publishing
  if (jobs.length >= 7) {
    const hourCounts: Record<number, number> = {};
    for (const job of jobs) {
      const hour = new Date(job.createdAt).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    }

    const maxHourCount = Math.max(...Object.values(hourCounts));
    const sameTimeRatio = maxHourCount / jobs.length;
    
    if (sameTimeRatio > 0.7) {
      if (analysis.patternType === 'random') {
        analysis.patternType = 'suspicious';
      }
      anomalyScore += 20;
    }
  }

  // Check for weekend-only publishing
  if (timeDistribution.weekendJobs > 0 && timeDistribution.weekdayJobs === 0) {
    anomalyScore += 10;
  }

  // Check for night-only publishing
  const nightRatio = timeDistribution.nightJobs / jobs.length;
  if (nightRatio > 0.8) {
    anomalyScore += 15;
  }

  // Cap anomaly score at 100
  analysis.anomalyScore = Math.min(anomalyScore, 100);
}

/**
 * Generate recommendations based on detected pattern
 */
function generateRecommendations(analysis: PatternAnalysis) {
  const recommendations: string[] = [];

  if (analysis.patternType === 'burst') {
    recommendations.push('Spread publishing over a longer time period to avoid detection');
    recommendations.push('Consider implementing random delays between publications');
    recommendations.push('Reduce rate limits to distribute load more evenly');
  }

  if (analysis.patternType === 'suspicious') {
    recommendations.push('Randomize publish times to appear more natural');
    recommendations.push('Add random delays between publishes (30-300 seconds)');
    recommendations.push('Vary the time of day when content is published');
  }

  if (analysis.anomalyScore >= 30) {
    const identicalIntervals = analysis.details.intervalStats?.stdDev && 
                               analysis.details.intervalStats.stdDev < 10;
    if (identicalIntervals) {
      recommendations.push('Vary the interval between publishes to avoid bot-like patterns');
    }
  }

  const timeDistribution = analysis.details.timeDistribution;
  if (timeDistribution) {
    if (timeDistribution.weekendJobs > 0 && timeDistribution.weekdayJobs === 0) {
      recommendations.push('Publish during weekdays as well to appear more natural');
    }

    const nightRatio = timeDistribution.nightJobs / analysis.details.jobCount;
    if (nightRatio > 0.8) {
      recommendations.push('Consider publishing during daytime hours for better engagement');
    }
  }

  if (analysis.patternType === 'steady' || analysis.patternType === 'random') {
    if (analysis.anomalyScore < 20) {
      recommendations.push('Publishing pattern looks natural - continue current approach');
    }
  }

  analysis.recommendations = recommendations;
}

/**
 * Get time window boundaries for analysis
 */
export function getTimeWindowBoundaries(timeWindow: PatternTimeWindow): { start: Date; end: Date } {
  const end = new Date();
  const start = new Date();

  switch (timeWindow) {
    case 'hourly':
      start.setHours(start.getHours() - 1);
      break;
    case 'daily':
      start.setDate(start.getDate() - 1);
      break;
    case 'weekly':
      start.setDate(start.getDate() - 7);
      break;
  }

  return { start, end };
}
