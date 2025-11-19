import type { RssPingService } from "@shared/schema";

export interface PingResult {
  service: string;
  success: boolean;
  responseData?: any;
  errorMessage?: string;
}

/**
 * Build XML-RPC payload for weblog update ping
 */
function buildXmlRpcPayload(blogName: string, blogUrl: string, feedUrl?: string): string {
  const escapedBlogName = blogName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  
  const escapedBlogUrl = blogUrl
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  let params = `
    <param><value><string>${escapedBlogName}</string></value></param>
    <param><value><string>${escapedBlogUrl}</string></value></param>`;

  if (feedUrl) {
    const escapedFeedUrl = feedUrl
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    params += `
    <param><value><string>${escapedFeedUrl}</string></value></param>`;
  }

  return `<?xml version="1.0"?>
<methodCall>
  <methodName>weblogUpdates.ping</methodName>
  <params>${params}
  </params>
</methodCall>`;
}

/**
 * Parse XML-RPC response for success/failure
 */
function parseXmlRpcResponse(responseText: string): { success: boolean; message?: string } {
  try {
    // Check for fault response
    if (responseText.includes('<fault>')) {
      const faultMatch = responseText.match(/<string>([^<]+)<\/string>/);
      return {
        success: false,
        message: faultMatch ? faultMatch[1] : 'XML-RPC fault response',
      };
    }

    // Check for boolean success indicator
    if (responseText.includes('<boolean>1</boolean>') || responseText.includes('<boolean>true</boolean>')) {
      return { success: true };
    }

    if (responseText.includes('<boolean>0</boolean>') || responseText.includes('<boolean>false</boolean>')) {
      return { success: false, message: 'Service returned false' };
    }

    // Check for string message
    const messageMatch = responseText.match(/<string>([^<]+)<\/string>/);
    const message = messageMatch ? messageMatch[1] : undefined;

    // If we got a response without explicit failure, consider it success
    return { success: true, message };
  } catch (error: any) {
    return { success: false, message: `Failed to parse response: ${error.message}` };
  }
}

/**
 * Ping Pingomatic service (supports multiple search engines and services)
 */
async function pingPingomatic(feedUrl: string, blogName: string, blogUrl: string): Promise<PingResult> {
  const endpoint = 'http://rpc.pingomatic.com/';
  
  try {
    const xmlPayload = buildXmlRpcPayload(blogName, blogUrl, feedUrl);
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml',
      },
      body: xmlPayload,
    });

    const responseText = await response.text();
    const parsed = parseXmlRpcResponse(responseText);

    if (!response.ok) {
      return {
        service: 'pingomatic',
        success: false,
        errorMessage: `HTTP ${response.status}: ${response.statusText}`,
        responseData: { statusCode: response.status, body: responseText },
      };
    }

    return {
      service: 'pingomatic',
      success: parsed.success,
      responseData: { statusCode: response.status, message: parsed.message, body: responseText },
      errorMessage: parsed.success ? undefined : (parsed.message || 'Ping failed'),
    };
  } catch (error: any) {
    return {
      service: 'pingomatic',
      success: false,
      errorMessage: error.message || 'Unknown error',
      responseData: { error: error.toString() },
    };
  }
}

/**
 * Ping Google Blog Search (XML-RPC)
 */
async function pingGoogle(feedUrl: string, blogName: string, blogUrl: string): Promise<PingResult> {
  const endpoint = 'http://blogsearch.google.com/ping/RPC2';
  
  try {
    const xmlPayload = buildXmlRpcPayload(blogName, blogUrl, feedUrl);
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml',
      },
      body: xmlPayload,
    });

    const responseText = await response.text();
    const parsed = parseXmlRpcResponse(responseText);

    if (!response.ok) {
      return {
        service: 'google',
        success: false,
        errorMessage: `HTTP ${response.status}: ${response.statusText}`,
        responseData: { statusCode: response.status, body: responseText },
      };
    }

    return {
      service: 'google',
      success: parsed.success,
      responseData: { statusCode: response.status, message: parsed.message, body: responseText },
      errorMessage: parsed.success ? undefined : (parsed.message || 'Ping failed'),
    };
  } catch (error: any) {
    return {
      service: 'google',
      success: false,
      errorMessage: error.message || 'Unknown error',
      responseData: { error: error.toString() },
    };
  }
}

/**
 * Ping Bing Webmaster (uses URL parameters instead of XML-RPC)
 */
async function pingBing(feedUrl: string, blogName: string, blogUrl: string): Promise<PingResult> {
  const endpoint = 'http://www.bing.com/webmaster/ping.aspx';
  
  try {
    const url = new URL(endpoint);
    url.searchParams.set('siteMap', feedUrl);
    
    const response = await fetch(url.toString(), {
      method: 'GET',
    });

    const responseText = await response.text();

    if (!response.ok) {
      return {
        service: 'bing',
        success: false,
        errorMessage: `HTTP ${response.status}: ${response.statusText}`,
        responseData: { statusCode: response.status, body: responseText },
      };
    }

    // Bing returns success if HTTP 200, check for common error indicators
    const hasError = responseText.toLowerCase().includes('error') || 
                     responseText.toLowerCase().includes('failed');

    return {
      service: 'bing',
      success: !hasError,
      responseData: { statusCode: response.status, body: responseText },
      errorMessage: hasError ? 'Response contains error indicators' : undefined,
    };
  } catch (error: any) {
    return {
      service: 'bing',
      success: false,
      errorMessage: error.message || 'Unknown error',
      responseData: { error: error.toString() },
    };
  }
}

/**
 * Ping Feedburner (XML-RPC)
 * Note: Feedburner service may be deprecated, but included for completeness
 */
async function pingFeedburner(feedUrl: string, blogName: string, blogUrl: string): Promise<PingResult> {
  const endpoint = 'http://ping.feedburner.com';
  
  try {
    const xmlPayload = buildXmlRpcPayload(blogName, blogUrl, feedUrl);
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml',
      },
      body: xmlPayload,
    });

    const responseText = await response.text();
    const parsed = parseXmlRpcResponse(responseText);

    if (!response.ok) {
      return {
        service: 'feedburner',
        success: false,
        errorMessage: `HTTP ${response.status}: ${response.statusText}`,
        responseData: { statusCode: response.status, body: responseText },
      };
    }

    return {
      service: 'feedburner',
      success: parsed.success,
      responseData: { statusCode: response.status, message: parsed.message, body: responseText },
      errorMessage: parsed.success ? undefined : (parsed.message || 'Ping failed'),
    };
  } catch (error: any) {
    return {
      service: 'feedburner',
      success: false,
      errorMessage: error.message || 'Unknown error',
      responseData: { error: error.toString() },
    };
  }
}

/**
 * Construct feed URL from published URL
 * Tries common RSS feed patterns
 */
export function constructFeedUrl(publishedUrl: string, customPattern?: string): string {
  try {
    const url = new URL(publishedUrl);
    
    // If custom pattern provided, use it
    if (customPattern) {
      return new URL(customPattern, url.origin).href;
    }
    
    // Try common patterns
    // 1. /feed.xml (most common)
    // 2. /rss/feed
    // 3. /feed
    // Default to /feed.xml
    return new URL('/feed.xml', url.origin).href;
  } catch (error) {
    // If URL parsing fails, return the original URL with /feed.xml appended
    return `${publishedUrl.replace(/\/$/, '')}/feed.xml`;
  }
}

/**
 * Extract blog name and URL from published URL
 */
export function extractBlogInfo(publishedUrl: string): { blogName: string; blogUrl: string } {
  try {
    const url = new URL(publishedUrl);
    return {
      blogName: url.hostname,
      blogUrl: url.origin,
    };
  } catch (error) {
    return {
      blogName: 'Blog',
      blogUrl: publishedUrl,
    };
  }
}

/**
 * Main ping service function - routes to appropriate service implementation
 */
export async function pingService(
  service: RssPingService,
  feedUrl: string,
  blogName: string,
  blogUrl: string
): Promise<PingResult> {
  console.log(`[RssPinger] Pinging ${service} with feed: ${feedUrl}`);
  
  switch (service) {
    case 'pingomatic':
      return pingPingomatic(feedUrl, blogName, blogUrl);
    case 'google':
      return pingGoogle(feedUrl, blogName, blogUrl);
    case 'bing':
      return pingBing(feedUrl, blogName, blogUrl);
    case 'feedburner':
      return pingFeedburner(feedUrl, blogName, blogUrl);
    default:
      return {
        service,
        success: false,
        errorMessage: `Unknown service: ${service}`,
      };
  }
}

/**
 * Ping multiple services in parallel
 */
export async function pingMultipleServices(
  services: RssPingService[],
  feedUrl: string,
  blogName: string,
  blogUrl: string
): Promise<PingResult[]> {
  const promises = services.map(service => 
    pingService(service, feedUrl, blogName, blogUrl)
  );
  
  return Promise.all(promises);
}
