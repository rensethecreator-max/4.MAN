import { ContentItem } from "@shared/schema";
import { createHash } from "crypto";
import { db } from "../db";
import { contentItems, publishJobs } from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";

export interface SafetyIssue {
  type: string;
  severity: 'low' | 'medium' | 'high';
  message: string;
  details?: any;
}

export interface SafetyCheckResult {
  passed: boolean;
  issues: SafetyIssue[];
}

function calculateContentHash(htmlBody: string): string {
  return createHash('sha256').update(htmlBody.trim()).digest('hex');
}

function extractLinks(htmlBody: string): string[] {
  const linkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>/gi;
  const links: string[] = [];
  let match;
  
  while ((match = linkRegex.exec(htmlBody)) !== null) {
    links.push(match[1]);
  }
  
  return links;
}

function extractText(htmlBody: string): string {
  return htmlBody.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function countWordFrequencies(text: string): Map<string, number> {
  const words = text.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const frequencies = new Map<string, number>();
  
  for (const word of words) {
    frequencies.set(word, (frequencies.get(word) || 0) + 1);
  }
  
  return frequencies;
}

async function checkDuplicateContent(content: ContentItem, issues: SafetyIssue[]): Promise<void> {
  const currentHash = calculateContentHash(content.htmlBody);
  
  const existingContent = await db
    .select({ 
      id: contentItems.id, 
      htmlBody: contentItems.htmlBody,
      title: contentItems.title 
    })
    .from(contentItems)
    .where(and(
      eq(contentItems.campaignId, content.campaignId),
      sql`${contentItems.id} != ${content.id}`
    ))
    .limit(100);
  
  for (const existing of existingContent) {
    const existingHash = calculateContentHash(existing.htmlBody);
    
    if (existingHash === currentHash) {
      issues.push({
        type: 'duplicate_content',
        severity: 'high',
        message: 'Content is 100% identical to existing content in this campaign',
        details: {
          duplicateContentId: existing.id,
          duplicateTitle: existing.title,
          similarity: 100,
        },
      });
      return;
    }
    
    const similarity = calculateSimilarity(content.htmlBody, existing.htmlBody);
    if (similarity > 90) {
      issues.push({
        type: 'duplicate_content',
        severity: 'medium',
        message: `Content is ${similarity.toFixed(1)}% similar to existing content`,
        details: {
          duplicateContentId: existing.id,
          duplicateTitle: existing.title,
          similarity: similarity,
        },
      });
      return;
    }
  }
}

function calculateSimilarity(text1: string, text2: string): number {
  const clean1 = extractText(text1).toLowerCase();
  const clean2 = extractText(text2).toLowerCase();
  
  if (clean1 === clean2) return 100;
  
  const words1 = new Set(clean1.split(/\s+/));
  const words2 = new Set(clean2.split(/\s+/));
  
  const intersection = new Set(Array.from(words1).filter(x => words2.has(x)));
  const union = new Set([...Array.from(words1), ...Array.from(words2)]);
  
  return (intersection.size / union.size) * 100;
}

function checkExcessiveLinks(content: ContentItem, issues: SafetyIssue[]): void {
  const links = extractLinks(content.htmlBody);
  
  if (links.length > 20) {
    issues.push({
      type: 'excessive_links',
      severity: 'high',
      message: `Content contains ${links.length} links (threshold: 20)`,
      details: {
        linkCount: links.length,
        threshold: 20,
      },
    });
  } else if (links.length > 10) {
    issues.push({
      type: 'excessive_links',
      severity: 'medium',
      message: `Content contains ${links.length} links (threshold: 10)`,
      details: {
        linkCount: links.length,
        threshold: 10,
      },
    });
  }
}

function checkKeywordStuffing(content: ContentItem, issues: SafetyIssue[]): void {
  const text = extractText(content.htmlBody);
  const frequencies = countWordFrequencies(text);
  
  for (const [word, count] of Array.from(frequencies.entries())) {
    if (count > 10) {
      issues.push({
        type: 'keyword_stuffing',
        severity: 'high',
        message: `Word "${word}" repeated ${count} times (threshold: 10)`,
        details: {
          word,
          count,
          threshold: 10,
        },
      });
      return;
    } else if (count > 5) {
      issues.push({
        type: 'keyword_stuffing',
        severity: 'medium',
        message: `Word "${word}" repeated ${count} times (threshold: 5)`,
        details: {
          word,
          count,
          threshold: 5,
        },
      });
      return;
    }
  }
}

function checkContentLength(content: ContentItem, issues: SafetyIssue[]): void {
  const text = extractText(content.htmlBody);
  const length = text.length;
  
  if (length < 50) {
    issues.push({
      type: 'short_content',
      severity: 'medium',
      message: `Content is very short (${length} characters, minimum recommended: 50)`,
      details: {
        length,
        threshold: 50,
      },
    });
  } else if (length < 100) {
    issues.push({
      type: 'short_content',
      severity: 'low',
      message: `Content is short (${length} characters, minimum recommended: 100)`,
      details: {
        length,
        threshold: 100,
      },
    });
  }
  
  if (length > 100000) {
    issues.push({
      type: 'long_content',
      severity: 'high',
      message: `Content is extremely long (${length} characters, maximum recommended: 100,000)`,
      details: {
        length,
        threshold: 100000,
      },
    });
  } else if (length > 50000) {
    issues.push({
      type: 'long_content',
      severity: 'medium',
      message: `Content is very long (${length} characters, maximum recommended: 50,000)`,
      details: {
        length,
        threshold: 50000,
      },
    });
  }
}

function checkAllCapsTitle(content: ContentItem, issues: SafetyIssue[]): void {
  const title = content.title.trim();
  
  if (title.length > 0 && title === title.toUpperCase() && /[A-Z]/.test(title)) {
    issues.push({
      type: 'all_caps_title',
      severity: 'low',
      message: 'Title is in all uppercase letters',
      details: {
        title: content.title,
      },
    });
  }
}

async function checkBulkCampaignPattern(content: ContentItem, issues: SafetyIssue[]): Promise<void> {
  const jobCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(publishJobs)
    .where(eq(publishJobs.contentItemId, content.id));
  
  const count = Number(jobCount[0]?.count || 0);
  
  if (count > 20) {
    issues.push({
      type: 'bulk_campaign',
      severity: 'medium',
      message: `Content scheduled for publishing to ${count} engines (threshold: 20)`,
      details: {
        engineCount: count,
        threshold: 20,
      },
    });
  }
}

export async function validateContent(content: ContentItem): Promise<SafetyCheckResult> {
  const issues: SafetyIssue[] = [];
  
  await checkDuplicateContent(content, issues);
  
  checkExcessiveLinks(content, issues);
  checkKeywordStuffing(content, issues);
  checkContentLength(content, issues);
  checkAllCapsTitle(content, issues);
  
  await checkBulkCampaignPattern(content, issues);
  
  const hasHighSeverity = issues.some(i => i.severity === 'high');
  const hasMediumSeverity = issues.some(i => i.severity === 'medium');
  
  return {
    passed: issues.length === 0 || (!hasHighSeverity && !hasMediumSeverity),
    issues,
  };
}

export async function validateCampaign(campaignId: string): Promise<{
  overallPassed: boolean;
  contentResults: Array<{
    contentId: string;
    title: string;
    result: SafetyCheckResult;
  }>;
}> {
  const campaignContent = await db
    .select()
    .from(contentItems)
    .where(eq(contentItems.campaignId, campaignId));
  
  const contentResults = [];
  let overallPassed = true;
  
  for (const content of campaignContent) {
    const result = await validateContent(content);
    contentResults.push({
      contentId: content.id,
      title: content.title,
      result,
    });
    
    if (!result.passed) {
      overallPassed = false;
    }
  }
  
  return {
    overallPassed,
    contentResults,
  };
}
