import type { Engine, ContentItem, Domain } from "@shared/schema";

export interface PublishResult {
  success: boolean;
  url?: string;
  error?: string;
}

interface GitHubAuthJson {
  token: string;
  public?: boolean;
}

interface GitHubGistResponse {
  id: string;
  html_url: string;
  public: boolean;
}

/**
 * GitHub Gist Publisher
 * 
 * Required engine.authJson format:
 * {
 *   "token": "github_pat_xxxxx",
 *   "public": false // optional, defaults to false (unlisted)
 * }
 * 
 * To create a Personal Access Token:
 * 1. Go to https://github.com/settings/tokens
 * 2. Click "Generate new token (classic)" or "Fine-grained token"
 * 3. Enable the "gist" scope
 * 4. Generate and copy the token (shown only once!)
 * 
 * Rate limit: 5,000 requests/hour with authentication
 */
export async function publish(
  content: ContentItem,
  engine: Engine,
  domain?: Domain
): Promise<PublishResult> {
  try {
    const authJson = engine.authJson as GitHubAuthJson | null;
    
    if (!authJson?.token) {
      throw new Error("GitHub token required in engine.authJson");
    }

    // Safe title with fallback
    const safeTitle = content.title?.trim() 
      || content.slug?.trim() 
      || `Content ${content.id || Date.now()}`;

    // Safe htmlBody with fallback
    const safeHtmlBody = content.htmlBody?.trim() 
      || '<p><em>No content available</em></p>';

    // Determine filename (use slug or generate from safeTitle)
    let filename: string;
    if (content.slug?.trim()) {
      filename = `${content.slug}.html`;
    } else {
      // Generate from safeTitle
      const slug = safeTitle
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');
      
      filename = slug ? `${slug}.html` : `content-${content.id || Date.now()}.html`;
    }

    // Prepare gist data
    const gistData = {
      description: safeTitle,
      public: authJson.public ?? false,
      files: {
        [filename]: {
          content: safeHtmlBody
        }
      }
    };

    // Call GitHub API
    const response = await fetch('https://api.github.com/gists', {
      method: 'POST',
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': `Bearer ${authJson.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(gistData),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMsg = errorData.message || `HTTP ${response.status}`;
      throw new Error(`GitHub API error: ${errorMsg}`);
    }

    const gistResponse = await response.json() as GitHubGistResponse;
    const gistUrl = gistResponse.html_url;

    console.log(`[GitHub Gist] Published: ${safeTitle} -> ${gistUrl}`);

    return {
      success: true,
      url: gistUrl,
    };
  } catch (error: any) {
    console.error(`[GitHub Gist] Publish failed:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}
