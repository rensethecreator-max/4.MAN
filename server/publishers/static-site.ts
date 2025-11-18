import type { Engine, ContentItem, Domain } from "@shared/schema";

export interface PublishResult {
  success: boolean;
  url?: string;
  error?: string;
}

export async function publish(
  content: ContentItem,
  engine: Engine,
  domain?: Domain
): Promise<PublishResult> {
  try {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, Math.random() * 400 + 100));

    // Simulate 10% failure rate for testing
    if (Math.random() < 0.1) {
      throw new Error("FTP upload timeout");
    }

    // Generate a fake static site URL
    const slug = content.slug || content.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const baseUrl = domain?.domain || engine.baseUrl || "static-site.example.com";
    const url = `https://${baseUrl}/${slug}.html`;

    console.log(`[StaticSite] Published: ${content.title} -> ${url}`);

    return {
      success: true,
      url,
    };
  } catch (error: any) {
    console.error(`[StaticSite] Publish failed:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}
