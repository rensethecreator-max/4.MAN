import type { Engine, ContentItem, Domain } from "@shared/schema";
import JSZip from 'jszip';

export interface PublishResult {
  success: boolean;
  url?: string;
  error?: string;
}

interface NetlifyAuthJson {
  accessToken: string;
  siteId: string;
}

interface NetlifyDeployResponse {
  id: string;
  url: string;
  deploy_url: string;
  state: string;
}

/**
 * Static Site Publisher (Netlify)
 * 
 * Required engine.authJson format:
 * {
 *   "accessToken": "netlify_access_token_here",
 *   "siteId": "your-site-id"
 * }
 * 
 * To get credentials:
 * 1. Go to https://app.netlify.com/user/applications
 * 2. Create a new Personal Access Token
 * 3. Create a site or get existing site ID from Netlify dashboard
 * 
 * This publisher creates standalone HTML pages and deploys them via ZIP upload.
 * Each deployment creates a new version of the static site.
 */
export async function publish(
  content: ContentItem,
  engine: Engine,
  domain?: Domain
): Promise<PublishResult> {
  try {
    const authJson = engine.authJson as NetlifyAuthJson | null;
    
    if (!authJson?.accessToken || !authJson?.siteId) {
      throw new Error("Netlify accessToken and siteId required in engine.authJson");
    }

    // Safe title with fallback - GUARANTEED to be a non-empty string
    const safeTitle = content.title?.trim() 
      || content.slug?.trim() 
      || `Content ${content.id || Date.now()}`;

    // Safe htmlBody with fallback - GUARANTEED to be a string
    const safeHtmlBody = content.htmlBody?.trim() 
      || '<p><em>No content available</em></p>';

    // Generate safe filename from slug or safeTitle (not raw content.title), with fallbacks
    let slug = content.slug?.trim();

    if (!slug) {
      // Try to generate from safeTitle (guaranteed to exist)
      slug = safeTitle
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');
    }

    // If slug is STILL empty (e.g., safeTitle was "Content 123" but all chars filtered), use ID fallbacks
    if (!slug) {
      // Fallback to content ID if available
      if (content.id) {
        slug = `content-${content.id}`;
      } else {
        // Ultimate fallback: timestamp
        slug = `content-${Date.now()}`;
      }
    }

    const filename = `${slug}.html`;

    console.log(`[Static Site/Netlify] Generated filename: ${filename} (content.id=${content.id}, slug=${content.slug}, title=${content.title}, safeTitle=${safeTitle}, hasHtmlBody=${!!content.htmlBody})`);

    // Create a complete HTML page with basic styling
    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(safeTitle)}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      line-height: 1.6;
      max-width: 800px;
      margin: 0 auto;
      padding: 2rem;
      color: #333;
    }
    h1 {
      color: #111;
      margin-bottom: 0.5rem;
    }
    .content {
      margin-top: 2rem;
    }
    img {
      max-width: 100%;
      height: auto;
    }
  </style>
</head>
<body>
  <article>
    <h1>${escapeHtml(safeTitle)}</h1>
    <div class="content">
      ${safeHtmlBody}
    </div>
  </article>
</body>
</html>`;

    // Create ZIP file in memory
    const zip = new JSZip();
    zip.file(filename, htmlContent);
    
    // Generate ZIP buffer
    const zipBuffer = await zip.generateAsync({ 
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 }
    });

    // Deploy to Netlify
    const response = await fetch(
      `https://api.netlify.com/api/v1/sites/${authJson.siteId}/deploys`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authJson.accessToken}`,
          'Content-Type': 'application/zip',
        },
        body: zipBuffer,
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.message || `HTTP ${response.status}`;
      throw new Error(`Netlify API error: ${errorMsg}`);
    }

    const deployResponse = await response.json() as NetlifyDeployResponse;
    
    // Determine base URL - use custom domain if provided, otherwise use Netlify deploy URL
    let baseUrl: string;
    if (domain?.domain) {
      // Custom domain provided
      baseUrl = domain.domain.startsWith('http') 
        ? domain.domain 
        : `https://${domain.domain}`;
    } else {
      // Use Netlify deploy URL
      baseUrl = deployResponse.deploy_url || deployResponse.url;
    }

    const pageUrl = `${baseUrl}/${filename}`;

    console.log(`[Static Site/Netlify] Published: ${safeTitle} -> ${pageUrl}`);

    return {
      success: true,
      url: pageUrl,
    };
  } catch (error: any) {
    console.error(`[Static Site] Publish failed:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}

// Helper function to escape HTML in title
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}
