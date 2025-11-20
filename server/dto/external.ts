import type { ContentItem, PublishJob, Engine, Campaign } from "@shared/schema";

// Whitelist of allowed PublishJob fields for external API
const PUBLIC_JOB_FIELDS = [
  "id",
  "contentItemId",
  "engineId",
  "domainId",
  "status",
  "publishedUrl",
  "errorMessage",
  "retryCount",
  "createdAt",
  "startedAt",
  "completedAt",
] as const;

// External PublishJob DTO (only allowed fields)
export type ExternalPublishJob = Pick<PublishJob, typeof PUBLIC_JOB_FIELDS[number]>;

// Whitelist of allowed Engine fields for external API (EXCLUDES authJson for security)
const PUBLIC_ENGINE_FIELDS = [
  "id",
  "type",
  "name",
  "isActive",
  "createdAt",
] as const;

// External Engine DTO (only allowed fields, NO authJson or credentials)
export type ExternalEngine = Pick<Engine, typeof PUBLIC_ENGINE_FIELDS[number]>;

// Sanitize Engine by explicitly picking allowed fields (SECURITY: excludes authJson)
export function sanitizeEngine(
  engine: Engine | undefined
): ExternalEngine | undefined {
  if (!engine) return undefined;
  
  const sanitized = {} as ExternalEngine;
  for (const key of PUBLIC_ENGINE_FIELDS) {
    (sanitized as any)[key] = engine[key];
  }
  return sanitized;
}

// Sanitize PublishJob by explicitly picking allowed fields
export function sanitizePublishJob(
  job: PublishJob | (PublishJob & Record<string, unknown>)
): ExternalPublishJob {
  const sanitized: Partial<ExternalPublishJob> = {};
  for (const key of PUBLIC_JOB_FIELDS) {
    (sanitized as any)[key] = job[key];
  }
  return sanitized as ExternalPublishJob;
}

// External DTO for content items (maps htmlBody → content)
export interface ExternalContentItem {
  id: string;
  campaignId: string;
  title: string;
  content: string;
  slug: string | null;
  createdAt: Date;
}

// Transform ContentItem (DB entity) to ExternalContentItem (public API)
export function toExternalContent(item: ContentItem): ExternalContentItem {
  return {
    id: item.id,
    campaignId: item.campaignId,
    title: item.title,
    content: item.htmlBody,
    slug: item.slug,
    createdAt: item.createdAt,
  };
}

// Transform job with relations for external API
export function toExternalJob(
  job: PublishJob,
  content?: ContentItem,
  engine?: Engine
): {
  job: ExternalPublishJob;
  content?: ExternalContentItem;
  engine?: ExternalEngine;
} {
  // Extract nested relations if present
  const jobWithRelations = job as PublishJob & { content?: ContentItem; engine?: Engine };
  const finalContent = content ?? jobWithRelations.content;
  const finalEngine = engine ?? jobWithRelations.engine;

  return {
    job: sanitizePublishJob(job), // Only whitelisted job fields
    content: finalContent ? toExternalContent(finalContent) : undefined,
    engine: sanitizeEngine(finalEngine), // SECURITY: Only whitelisted engine fields, NO authJson
  };
}

// Transform campaign creation response
export function toExternalCampaignResponse(response: {
  campaign: Campaign;
  contentItems: ContentItem[];
  jobs?: PublishJob[];
}): {
  campaign: Campaign;
  contentItems: ExternalContentItem[];
  jobs?: ExternalPublishJob[];
} {
  return {
    campaign: response.campaign,
    contentItems: response.contentItems.map(toExternalContent),
    jobs: response.jobs?.map(sanitizePublishJob),
  };
}

// Transform content addition response
export function toExternalContentResponse(response: {
  contentItems: ContentItem[];
  jobs?: PublishJob[];
}): {
  contentItems: ExternalContentItem[];
  jobs?: ExternalPublishJob[];
} {
  return {
    contentItems: response.contentItems.map(toExternalContent),
    jobs: response.jobs?.map(sanitizePublishJob),
  };
}
