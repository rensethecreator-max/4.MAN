import type { Engine, ContentItem, Domain } from "@shared/schema";

export interface PublishResult {
  success: boolean;
  url?: string;
  error?: string;
}

interface WordPressAuthJson {
  siteUrl: string;
  username: string;
  applicationPassword: string;
}

interface WordPressResponse {
  id: number;
  link: string;
  status: string;
}

/**
 * WordPress Publisher
 * 
 * Required engine.authJson format:
 * {
 *   "siteUrl": "https://example.com",
 *   "username": "your_wp_username",
 *   "applicationPassword": "xxxx xxxx xxxx xxxx xxxx xxxx"
 * }
 * 
 * To generate an application password:
 * 1. Go to Users → Your Profile in WordPress admin
 * 2. Scroll to "Application Passwords" section
 * 3. Enter a name and click "Add New Application Password"
 * 4. Copy the generated password (shown only once!)
 * 
 * Note: Requires WordPress 5.6+ and HTTPS (or localhost in dev mode)
 */
export async function publish(
  content: ContentItem,
  engine: Engine,
  domain?: Domain
): Promise<PublishResult> {
  try {
    // Extract credentials from engine.authJson
    const authJson = engine.authJson as WordPressAuthJson | null;
    
    if (!authJson?.siteUrl || !authJson?.username || !authJson?.applicationPassword) {
      throw new Error("WordPress siteUrl, username, and applicationPassword required in engine.authJson");
    }

    // Clean up site URL (remove trailing slash)
    const siteUrl = authJson.siteUrl.replace(/\/$/, '');
    
    // Safe fallbacks for optional fields
    const safeTitle = content.title?.trim() 
      || content.slug?.trim() 
      || `Content ${content.id || Date.now()}`;
    
    const safeHtmlBody = content.htmlBody?.trim() 
      || '<p><em>No content available</em></p>';
    
    // Prepare WordPress post data
    const postData: any = {
      title: safeTitle,
      content: safeHtmlBody,
      status: 'publish', // or 'draft' if you prefer
    };

    // Add excerpt if available (use first paragraph or generate from content)
    const plainText = safeHtmlBody.replace(/<[^>]+>/g, '');
    const excerpt = plainText.substring(0, 150).trim();
    if (excerpt) {
      postData.excerpt = excerpt;
    }

    // Handle categories and tags from metaJson
    const metaJson = content.metaJson as any;
    if (metaJson) {
      if (metaJson.categories && Array.isArray(metaJson.categories)) {
        postData.categories = metaJson.categories;
      }
      if (metaJson.tags && Array.isArray(metaJson.tags)) {
        postData.tags = metaJson.tags;
      }
    }

    // Also handle tags from content.tags array (if they're tag IDs)
    if (content.tags && content.tags.length > 0) {
      // If tags are strings, we'd need to look up tag IDs first
      // For now, assume they might be tag IDs if numeric
      const numericTags = content.tags
        .map(t => parseInt(t as any))
        .filter(t => !isNaN(t));
      
      if (numericTags.length > 0 && !postData.tags) {
        postData.tags = numericTags;
      }
    }

    // Add slug if available
    if (content.slug) {
      postData.slug = content.slug;
    }

    // Create Basic Auth header
    const credentials = Buffer.from(
      `${authJson.username}:${authJson.applicationPassword.replace(/\s/g, '')}`
    ).toString('base64');

    // Call WordPress REST API
    const apiUrl = `${siteUrl}/wp-json/wp/v2/posts`;
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${credentials}`,
      },
      body: JSON.stringify(postData),
    });

    const responseData = await response.json();

    if (!response.ok) {
      const errorMsg = responseData.message || responseData.code || `HTTP ${response.status}`;
      throw new Error(`WordPress API error: ${errorMsg}`);
    }

    const wpResponse = responseData as WordPressResponse;
    const postUrl = wpResponse.link;

    console.log(`[WordPress] Published: ${safeTitle} -> ${postUrl}`);

    return {
      success: true,
      url: postUrl,
    };
  } catch (error: any) {
    console.error(`[WordPress] Publish failed:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}
