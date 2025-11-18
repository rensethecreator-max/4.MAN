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
      throw new Error("Paste service rate limit exceeded");
    }

    // Generate a fake paste URL
    const pasteId = Math.random().toString(36).substring(2, 10).toUpperCase();
    const baseUrl = domain?.domain || engine.baseUrl || "pastebin.com";
    const url = `https://${baseUrl}/${pasteId}`;

    console.log(`[PastePlatform] Published: ${content.title} -> ${url}`);

    return {
      success: true,
      url,
    };
  } catch (error: any) {
    console.error(`[PastePlatform] Publish failed:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}
