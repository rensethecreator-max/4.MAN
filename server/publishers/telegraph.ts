/**
 * Telegraph Publisher
 * 
 * Required engine.authJson format:
 * {
 *   "access_token": "your_telegraph_access_token_here",
 *   "author_name": "Author Name (optional)",
 *   "author_url": "https://example.com (optional)"
 * }
 * 
 * To get an access_token:
 * curl -X POST https://api.telegra.ph/createAccount \
 *   -H "Content-Type: application/json" \
 *   -d '{"short_name": "YourBotName", "author_name": "Your Name"}'
 * 
 * Save the access_token from the response immediately - it cannot be retrieved later.
 */

import type { Engine, ContentItem, Domain } from "@shared/schema";
import { parseDocument } from 'htmlparser2';
import { Element, Text, isText } from 'domhandler';

export interface PublishResult {
  success: boolean;
  url?: string;
  error?: string;
}

interface TelegraphNode {
  tag?: string;
  attrs?: Record<string, string>;
  children?: (string | TelegraphNode)[];
}

interface TelegraphAuthJson {
  access_token: string;
  author_name?: string;
  author_url?: string;
}

/**
 * Map HTML tag names to Telegraph tag names
 */
function mapHtmlTagToTelegraph(htmlTag: string): string | null {
  const tagMap: Record<string, string> = {
    'p': 'p',
    'h1': 'h3', // Map h1 to h3 (Telegraph only has h3 and h4)
    'h2': 'h3',
    'h3': 'h3',
    'h4': 'h4',
    'h5': 'h4',
    'h6': 'h4',
    'strong': 'strong',
    'b': 'strong',
    'em': 'em',
    'i': 'em',
    'u': 'u',
    's': 's',
    'strike': 's',
    'del': 's',
    'a': 'a',
    'br': 'br',
    'img': 'img',
    'blockquote': 'blockquote',
    'pre': 'pre',
    'code': 'code',
  };
  
  return tagMap[htmlTag] || null;
}

/**
 * Process child nodes and return array of strings and Telegraph nodes
 */
function processChildren(children: any[]): (string | TelegraphNode)[] {
  const result: (string | TelegraphNode)[] = [];
  
  for (const child of children) {
    if (isText(child)) {
      // Text node - preserve whitespace
      const text = (child as Text).data;
      if (text) {
        result.push(text);
      }
    } else if ((child as Element).name) {
      const element = child as Element;
      const tagName = element.name.toLowerCase();
      const telegraphTag = mapHtmlTagToTelegraph(tagName);
      
      if (telegraphTag) {
        const childChildren = processChildren(element.children);
        
        // Handle special tags
        if (tagName === 'a') {
          const href = element.attribs?.href;
          if (href && childChildren.length > 0) {
            result.push({
              tag: "a",
              attrs: { href },
              children: childChildren
            });
          }
        } else if (tagName === 'img') {
          const src = element.attribs?.src;
          if (src) {
            result.push({
              tag: "img",
              attrs: { src }
            });
          }
        } else if (tagName === 'br') {
          result.push({ tag: "br" });
        } else if (childChildren.length > 0) {
          result.push({
            tag: telegraphTag,
            children: childChildren
          });
        }
      } else {
        // Unsupported tag - just extract text content
        const childChildren = processChildren(element.children);
        result.push(...childChildren);
      }
    }
  }
  
  return result;
}

/**
 * Process a list element (ul or ol) and convert to Telegraph paragraphs
 */
function processListElement(listElement: Element, isOrdered: boolean): TelegraphNode[] {
  const nodes: TelegraphNode[] = [];
  let counter = 1;
  
  for (const child of listElement.children) {
    if ((child as Element).name?.toLowerCase() === 'li') {
      const liElement = child as Element;
      const liChildren = processChildren(liElement.children);
      
      if (liChildren.length > 0) {
        // Add list prefix
        const prefix = isOrdered ? `${counter}. ` : '• ';
        nodes.push({
          tag: 'p',
          children: [prefix, ...liChildren]
        });
        if (isOrdered) counter++;
      }
    }
  }
  
  return nodes;
}

/**
 * Extract plain text content from DOM (last resort fallback)
 */
function extractTextContent(node: any): string {
  if (isText(node)) {
    return (node as Text).data || '';
  }
  
  if ((node as Element).children) {
    let text = '';
    for (const child of (node as Element).children) {
      text += extractTextContent(child);
    }
    return text;
  }
  
  return '';
}

/**
 * Process an element, or flatten its children if it's unsupported
 */
function processElementOrFlatten(node: any): TelegraphNode[] {
  const element = node as Element;
  const tagName = element.name?.toLowerCase();
  
  if (!tagName) {
    return [];
  }
  
  // Special handling for lists
  if (tagName === 'ul' || tagName === 'ol') {
    return processListElement(element, tagName === 'ol');
  }
  
  // Check if supported
  const telegraphTag = mapHtmlTagToTelegraph(tagName);
  
  if (telegraphTag) {
    const node = domNodeToTelegraphNode(element);
    return node ? [node] : [];
  } else {
    // Unsupported wrapper (div, section, etc.) - flatten children
    const childNodes: TelegraphNode[] = [];
    for (const child of element.children) {
      const processed = processElementOrFlatten(child);
      childNodes.push(...processed);
    }
    return childNodes;
  }
}

/**
 * Convert a DOM node to Telegraph node format
 */
function domNodeToTelegraphNode(node: any): TelegraphNode | null {
  // Handle text nodes
  if (isText(node)) {
    return null; // Text nodes are handled by their parents
  }
  
  if (!(node as Element).name) {
    return null;
  }
  
  const element = node as Element;
  const tagName = element.name.toLowerCase();
  
  // Skip list elements (handled separately)
  if (tagName === 'ul' || tagName === 'ol' || tagName === 'li') {
    return null;
  }
  
  // Map HTML tags to Telegraph tags
  const telegraphTag = mapHtmlTagToTelegraph(tagName);
  
  if (!telegraphTag) {
    // Unsupported tag - return null; parent will handle flattening children
    return null;
  }
  
  // Process children
  const children = processChildren(element.children);
  
  // Handle tags with attributes (like <a>)
  if (tagName === 'a') {
    const href = element.attribs?.href;
    if (href && children.length > 0) {
      return {
        tag: "a",
        attrs: { href },
        children
      };
    }
  }
  
  // Handle tags with src (like <img>)
  if (tagName === 'img') {
    const src = element.attribs?.src;
    if (src) {
      return {
        tag: "img",
        attrs: { src }
      };
    }
  }
  
  // Regular tags
  if (children.length > 0) {
    return {
      tag: telegraphTag,
      children
    };
  }
  
  return null;
}

/**
 * Convert HTML string to Telegraph Node array using proper HTML parsing
 */
function htmlToTelegraphNodes(html: string): TelegraphNode[] {
  const nodes: TelegraphNode[] = [];
  
  if (!html || !html.trim()) {
    return [{ tag: "p", children: [""] }];
  }
  
  // Parse HTML into DOM
  const dom = parseDocument(html);
  
  // Process each top-level element
  for (const child of dom.children) {
    const processed = processElementOrFlatten(child);
    nodes.push(...processed);
  }
  
  if (nodes.length === 0) {
    // Only use fallback if truly no content
    const textContent = extractTextContent(dom);
    if (textContent.trim()) {
      nodes.push({ tag: "p", children: [textContent] });
    } else {
      nodes.push({ tag: "p", children: [""] });
    }
  }
  
  return nodes;
}

export async function publish(
  content: ContentItem,
  engine: Engine,
  domain?: Domain
): Promise<PublishResult> {
  try {
    // Extract access token from engine.authJson
    const authJson = engine.authJson as TelegraphAuthJson | null;
    
    if (!authJson?.access_token) {
      throw new Error("Telegraph access_token not configured in engine.authJson");
    }

    // Safe fallbacks for optional fields
    const safeTitle = content.title?.trim() 
      || content.slug?.trim() 
      || `Content ${content.id || Date.now()}`;
    
    const safeHtmlBody = content.htmlBody?.trim() 
      || '<p><em>No content available</em></p>';

    // Convert HTML body to Telegraph Node format
    const telegraphContent = htmlToTelegraphNodes(safeHtmlBody);

    // Prepare request payload
    const payload = {
      access_token: authJson.access_token,
      title: safeTitle,
      content: telegraphContent,
      author_name: authJson.author_name || undefined,
      author_url: authJson.author_url || undefined,
      return_content: false
    };

    // Call Telegraph API
    const response = await fetch('https://api.telegra.ph/createPage', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || !data.ok) {
      const errorMsg = data.error || `HTTP ${response.status}`;
      throw new Error(`Telegraph API error: ${errorMsg}`);
    }

    const pageUrl = data.result.url;
    console.log(`[Telegraph] Published: ${safeTitle} -> ${pageUrl}`);

    return {
      success: true,
      url: pageUrl,
    };
  } catch (error: any) {
    console.error(`[Telegraph] Publish failed:`, error.message);
    return {
      success: false,
      error: error.message,
    };
  }
}
