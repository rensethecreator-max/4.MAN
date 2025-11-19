export function interpretIssue(issueType: string): string {
  const interpretations: Record<string, string> = {
    RATE_LIMIT: 'Platform rate limited. Engine needs backoff period and reduced posting frequency.',
    PROXY_TIMEOUT: 'Proxy connection dead. Replace with new proxy immediately.',
    ENGINE_FAILURE: 'Engine configuration invalid or platform blocking requests. Check credentials and platform status.',
    PLATFORM_BLOCK: 'Platform detected automated activity. Rotate user agent, reduce frequency, add delays.',
    HIGH_FAILURE_RATE: 'Excessive failures indicate systematic problem. Review engine config, check platform changes, verify credentials.',
    STUCK_CAMPAIGN: 'Campaign not progressing. Check for failed jobs, disabled engines, or queue issues.',
  };

  return interpretations[issueType] || 'Unknown issue type.';
}
