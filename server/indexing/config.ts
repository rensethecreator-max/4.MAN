/**
 * Centralized IndexNow configuration and provider management
 */

export type IndexingProvider = 'bing' | 'yandex';

interface IndexingConfig {
  enabled: boolean;
  apiKey: string | null;
  defaultProvider: IndexingProvider;
  enabledProviders: IndexingProvider[];
}

function loadIndexingConfig(): IndexingConfig {
  const apiKey = process.env.INDEXNOW_API_KEY || null;
  
  // Indexing is enabled if API key is present
  const enabled = !!apiKey;
  
  // Default to Bing (most widely used)
  const defaultProvider: IndexingProvider = 'bing';
  
  // With a single INDEXNOW_API_KEY, both providers are supported
  const enabledProviders: IndexingProvider[] = enabled ? ['bing', 'yandex'] : [];
  
  return {
    enabled,
    apiKey,
    defaultProvider,
    enabledProviders,
  };
}

export const indexingConfig = loadIndexingConfig();

/**
 * Check if a provider is configured and available
 */
export function isProviderEnabled(provider: IndexingProvider): boolean {
  return indexingConfig.enabledProviders.includes(provider);
}

/**
 * Validate provider or throw error with helpful message
 */
export function validateProvider(provider: IndexingProvider): void {
  if (!indexingConfig.enabled) {
    throw new Error('Indexing is not enabled. Set INDEXNOW_API_KEY environment variable.');
  }
  
  if (!isProviderEnabled(provider)) {
    throw new Error(`Provider "${provider}" is not configured. Available: ${indexingConfig.enabledProviders.join(', ')}`);
  }
}

/**
 * Get default provider for auto-indexing
 */
export function getDefaultProvider(): IndexingProvider {
  if (!indexingConfig.enabled) {
    throw new Error('Indexing is not enabled');
  }
  return indexingConfig.defaultProvider;
}
