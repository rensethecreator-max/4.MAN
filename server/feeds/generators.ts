import type { PublishedContent } from "@shared/schema";

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatRFC822Date(date: Date): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  const day = days[date.getUTCDay()];
  const dateNum = date.getUTCDate().toString().padStart(2, '0');
  const month = months[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const hours = date.getUTCHours().toString().padStart(2, '0');
  const minutes = date.getUTCMinutes().toString().padStart(2, '0');
  const seconds = date.getUTCSeconds().toString().padStart(2, '0');
  
  return `${day}, ${dateNum} ${month} ${year} ${hours}:${minutes}:${seconds} GMT`;
}

function formatISO8601Date(date: Date): string {
  return date.toISOString();
}

export interface FeedMetadata {
  title: string;
  description: string;
  link?: string;
  home_page_url?: string;
  feed_url?: string;
}

export interface RSSFeedMetadata {
  title: string;
  description: string;
  link: string;
  feed_url: string;
}

export function generateRSSFeed(items: PublishedContent[], metadata: RSSFeedMetadata): string {
  // Validate required metadata - link must be non-empty absolute URL
  const link = metadata.link?.trim() || '';
  if (!link || !link.startsWith('http')) {
    throw new Error('RSS feed requires valid absolute URL for channel link');
  }
  
  const feedUrl = metadata.feed_url?.trim() || '';
  if (!feedUrl || !feedUrl.startsWith('http')) {
    throw new Error('RSS feed requires valid absolute URL for feed_url');
  }

  const lastBuildDate = items.length > 0 ? items[0].completedAt : new Date();
  
  const rssItems = items.map(item => `    <item>
      <title>${escapeXml(item.title)}</title>
      <description><![CDATA[${item.htmlBody}]]></description>
      <link>${escapeXml(item.publishedUrl)}</link>
      <pubDate>${formatRFC822Date(item.completedAt)}</pubDate>
      <guid>${escapeXml(item.publishedUrl)}</guid>
    </item>`).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(metadata.title)}</title>
    <description>${escapeXml(metadata.description)}</description>
    <link>${escapeXml(link)}</link>
    <language>en-us</language>
    <lastBuildDate>${formatRFC822Date(lastBuildDate)}</lastBuildDate>
${rssItems}
  </channel>
</rss>`;
}

export interface SitemapUrl {
  url: string;
  lastModified: Date;
}

export function generateSitemap(urls: SitemapUrl[]): string {
  if (urls.length === 0) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
</urlset>`;
  }

  const urlElements = urls.map(item => `  <url>
    <loc>${escapeXml(item.url)}</loc>
    <lastmod>${formatISO8601Date(item.lastModified)}</lastmod>
  </url>`).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlElements}
</urlset>`;
}

export interface JSONFeedItem {
  id: string;
  url: string;
  title: string;
  content_html: string;
  date_published: string;
}

export interface JSONFeedMetadata {
  title: string;
  description: string;
  home_page_url: string;
  feed_url: string;
}

export function generateJSONFeed(items: PublishedContent[], metadata: JSONFeedMetadata): string {
  const feedItems: JSONFeedItem[] = items.map(item => ({
    id: item.publishedUrl,
    url: item.publishedUrl,
    title: item.title,
    content_html: item.htmlBody,
    date_published: formatISO8601Date(item.completedAt),
  }));

  const feed = {
    version: "https://jsonfeed.org/version/1.1",
    title: metadata.title,
    description: metadata.description,
    home_page_url: metadata.home_page_url,
    feed_url: metadata.feed_url,
    items: feedItems,
  };

  return JSON.stringify(feed, null, 2);
}
