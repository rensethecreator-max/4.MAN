import * as telegraph from "./telegraph";
import * as wordpress from "./wordpress";
import * as staticSite from "./static-site";
import * as githubGist from "./github-gist";
import * as pastePlatform from "./paste-platform";
import type { Engine, ContentItem, Domain } from "@shared/schema";

export interface PublishResult {
  success: boolean;
  url?: string;
  error?: string;
}

export async function publishContent(
  content: ContentItem,
  engine: Engine,
  domain?: Domain
): Promise<PublishResult> {
  switch (engine.type) {
    case "telegraph":
      return telegraph.publish(content, engine, domain);
    case "wordpress":
      return wordpress.publish(content, engine, domain);
    case "static_site":
      return staticSite.publish(content, engine, domain);
    case "github_gist":
      return githubGist.publish(content, engine, domain);
    case "paste_platform":
      return pastePlatform.publish(content, engine, domain);
    default:
      return {
        success: false,
        error: `Unknown engine type: ${engine.type}`,
      };
  }
}
