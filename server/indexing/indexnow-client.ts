/**
 * IndexNow API Client
 * 
 * Submits URLs to search engines (Google, Bing, Yandex) via the IndexNow protocol.
 * Handles API key management, retries, and graceful error handling.
 */

export interface IndexingResult {
  success: boolean;
  statusCode?: number;
  responseData?: any;
  errorMessage?: string;
}

type ServiceType = 'indexnow' | 'bing' | 'yandex';

export class IndexNowClient {
  private apiKey: string | null;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.INDEXNOW_API_KEY || null;
    
    if (!this.apiKey) {
      console.warn('[IndexNow] Warning: No API key provided. Running in mock mode for development.');
    }
  }

  /**
   * Submit a single URL to the specified search engine service
   */
  async submitUrl(url: string, service: ServiceType = 'indexnow'): Promise<IndexingResult> {
    console.log(`[IndexNow] Submitting URL: ${url} to ${service}`);

    if (!this.apiKey) {
      console.warn('[IndexNow] Mock success - no API key configured');
      return {
        success: true,
        statusCode: 200,
        responseData: { mock: true },
        errorMessage: undefined,
      };
    }

    // Validate URL and extract host - return error if invalid
    let host: string;
    try {
      host = this.extractHost(url);
    } catch (error: any) {
      const errorMessage = `Invalid URL: ${url}`;
      console.log(`[IndexNow] Failed: ${errorMessage}`);
      return {
        success: false,
        statusCode: undefined,
        responseData: undefined,
        errorMessage,
      };
    }

    const endpoint = this.getEndpoint(service);

    const payload = {
      host,
      key: this.apiKey,
      urlList: [url],
    };

    return await this.submitRequest(endpoint, payload);
  }

  /**
   * Submit multiple URLs to the specified search engine service (batch)
   */
  async submitUrls(urls: string[], service: ServiceType = 'indexnow'): Promise<IndexingResult[]> {
    console.log(`[IndexNow] Submitting ${urls.length} URLs to ${service}`);

    if (!this.apiKey) {
      console.warn('[IndexNow] Mock success - no API key configured');
      return urls.map(() => ({
        success: true,
        statusCode: 200,
        responseData: { mock: true },
        errorMessage: undefined,
      }));
    }

    if (urls.length === 0) {
      return [];
    }

    // Validate all URLs first and filter out invalid ones
    const validationResults: { url: string; host: string | null; error: string | null }[] = [];
    
    for (const url of urls) {
      try {
        const host = this.extractHost(url);
        validationResults.push({ url, host, error: null });
      } catch (error: any) {
        const errorMessage = `Invalid URL: ${url}`;
        console.log(`[IndexNow] Failed: ${errorMessage}`);
        validationResults.push({ url, host: null, error: errorMessage });
      }
    }

    // Separate valid and invalid URLs
    const validUrls = validationResults.filter(r => r.host !== null);
    const invalidResults = validationResults
      .filter(r => r.error !== null)
      .map(r => ({
        success: false,
        statusCode: undefined,
        responseData: undefined,
        errorMessage: r.error!,
      }));

    // If no valid URLs, return all error results
    if (validUrls.length === 0) {
      return invalidResults;
    }

    // Submit all valid URLs using the first URL's host
    const host = validUrls[0].host!;
    const endpoint = this.getEndpoint(service);

    const payload = {
      host,
      key: this.apiKey,
      urlList: validUrls.map(v => v.url),
    };

    const batchResult = await this.submitRequest(endpoint, payload);
    
    // Return unique result object for each URL
    const validResults = validUrls.map(() => ({
      success: batchResult.success,
      statusCode: batchResult.statusCode,
      responseData: batchResult.responseData,
      errorMessage: batchResult.errorMessage,
    }));

    // Combine valid and invalid results in original order
    const results: IndexingResult[] = [];
    let validIndex = 0;
    let invalidIndex = 0;

    for (const validation of validationResults) {
      if (validation.error === null) {
        results.push(validResults[validIndex++]);
      } else {
        results.push(invalidResults[invalidIndex++]);
      }
    }

    return results;
  }

  /**
   * Submit request with retry logic
   */
  private async submitRequest(
    endpoint: string,
    payload: { host: string; key: string; urlList: string[] },
    retryCount: number = 0
  ): Promise<IndexingResult> {
    const maxRetries = 2;
    const timeoutMs = 10000;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const statusCode = response.status;
      let responseData: any;

      try {
        const text = await response.text();
        responseData = text ? JSON.parse(text) : {};
      } catch {
        responseData = {};
      }

      if (response.ok || statusCode === 202) {
        console.log(`[IndexNow] Success: ${statusCode}`);
        return {
          success: true,
          statusCode,
          responseData,
          errorMessage: undefined,
        };
      }

      if (statusCode >= 500 && retryCount < maxRetries) {
        const delay = Math.pow(2, retryCount) * 1000;
        console.log(`[IndexNow] Server error ${statusCode}, retrying in ${delay}ms (attempt ${retryCount + 1}/${maxRetries})`);
        await this.sleep(delay);
        return await this.submitRequest(endpoint, payload, retryCount + 1);
      }

      const errorMessage = `HTTP ${statusCode}: ${responseData?.message || response.statusText}`;
      console.log(`[IndexNow] Failed: ${errorMessage}`);
      
      return {
        success: false,
        statusCode,
        responseData,
        errorMessage,
      };

    } catch (error: any) {
      if (error.name === 'AbortError') {
        const errorMessage = 'Request timeout (10s)';
        console.log(`[IndexNow] Failed: ${errorMessage}`);
        return {
          success: false,
          statusCode: undefined,
          responseData: undefined,
          errorMessage,
        };
      }

      if (retryCount < maxRetries) {
        const delay = Math.pow(2, retryCount) * 1000;
        console.log(`[IndexNow] Network error, retrying in ${delay}ms (attempt ${retryCount + 1}/${maxRetries}): ${error.message}`);
        await this.sleep(delay);
        return await this.submitRequest(endpoint, payload, retryCount + 1);
      }

      const errorMessage = `Network error: ${error.message}`;
      console.log(`[IndexNow] Failed: ${errorMessage}`);
      
      return {
        success: false,
        statusCode: undefined,
        responseData: undefined,
        errorMessage,
      };
    }
  }

  /**
   * Extract host from URL (e.g., "https://example.com/page" -> "example.com")
   */
  private extractHost(url: string): string {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname;
    } catch (error) {
      throw new Error(`Invalid URL: ${url}`);
    }
  }

  /**
   * Get API endpoint for the specified service
   */
  private getEndpoint(service: ServiceType): string {
    const endpoints: Record<ServiceType, string> = {
      indexnow: 'https://api.indexnow.org/indexnow',
      bing: 'https://www.bing.com/indexnow',
      yandex: 'https://yandex.com/indexnow',
    };

    return endpoints[service];
  }

  /**
   * Sleep helper for retry backoff
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Testing:
// const client = new IndexNowClient();
// const result = await client.submitUrl('https://example.com/test', 'indexnow');
// console.log(result);
