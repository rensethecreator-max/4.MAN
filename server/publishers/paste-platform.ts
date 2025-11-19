import type { Engine, ContentItem, Domain } from "@shared/schema";

export interface PublishResult {
  success: boolean;
  url?: string;
  error?: string;
}

interface PastebinAuthJson {
  api_dev_key: string;
  paste_private?: number; // 0=public, 1=unlisted, 2=private
  paste_expire?: string; // N, 10M, 1H, 1D, 1W, 2W, 1M, 6M, 1Y
}

/**
 * Pastebin Publisher
 * 
 * Required engine.authJson format:
 * {
 *   "api_dev_key": "your_pastebin_dev_key",
 *   "paste_private": 1, // optional: 0=public, 1=unlisted, 2=private
 *   "paste_expire": "1M" // optional: N, 10M, 1H, 1D, 1W, 2W, 1M, 6M, 1Y
 * }
 * 
 * To get your Developer API Key:
 * 1. Create account at https://pastebin.com
 * 2. Go to https://pastebin.com/doc_api
 * 3. Your developer key is shown there (login required)
 * 
 * Note: Private pastes (paste_private=2) require additional user authentication
 */
export async function publish(
  content: ContentItem,
  engine: Engine,
  domain?: Domain
): Promise<PublishResult> {
  try {
    const authJson = engine.authJson as PastebinAuthJson | null;
    
    if (!authJson?.api_dev_key) {
      throw new Error("Pastebin api_dev_key required in engine.authJson");
    }

    // Safe title with fallback
    const safeTitle = content.title?.trim() 
      || content.slug?.trim() 
      || `Content ${content.id || Date.now()}`;

    // Safe htmlBody with fallback
    const safeHtmlBody = content.htmlBody?.trim() 
      || '<p><em>No content available</em></p>';

    // Prepare form data
    const formData = new URLSearchParams({
      api_dev_key: authJson.api_dev_key,
      api_option: 'paste',
      api_paste_code: safeHtmlBody,
      api_paste_name: safeTitle,
      api_paste_format: 'html5',
      api_paste_private: String(authJson.paste_private ?? 1),
      api_paste_expire_date: authJson.paste_expire ?? 'N',
    });

    // Call Pastebin API
    const response = await fetch('https://pastebin.com/api/api_post.php', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    const responseText = await response.text();

    // Check for error
    if (responseText.startsWith('Bad API request') || !response.ok) {
      throw new Error(`Pastebin API error: ${responseText}`);
    }

    const pasteUrl = responseText.trim();

    console.log(`[Pastebin] Published: ${safeTitle} -> ${pasteUrl}`);

    return {
      success: true,
      url: pasteUrl,
    };
  } catch (error: any) {
    console.error(`[Pastebin] Publish failed:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}
