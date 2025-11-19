import type { RequestHandler } from "express";
import crypto from "crypto";
import { storage } from "./storage";

function hashApiKey(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}

export const requireApiKey: RequestHandler = async (req, res, next) => {
  const apiKey = req.headers["x-api-key"] as string;

  if (!apiKey) {
    return res.status(401).json({ error: "Missing X-API-Key header" });
  }

  try {
    const keyHash = hashApiKey(apiKey);
    const key = await storage.getApiKeyByHash(keyHash);

    if (!key) {
      return res.status(401).json({ error: "Invalid API key" });
    }

    if (!key.isActive) {
      return res.status(401).json({ error: "API key has been revoked" });
    }

    if (key.expiresAt && new Date() > new Date(key.expiresAt)) {
      return res.status(401).json({ error: "API key has expired" });
    }

    // Update usage stats (fire-and-forget)
    storage.updateApiKeyUsage(key.id).catch(console.error);

    // Attach key info to request for logging
    (req as any).apiKey = key;

    next();
  } catch (error) {
    console.error("API key validation error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// Helper to generate a new API key
export function generateApiKey(): string {
  return `4man_${crypto.randomBytes(32).toString("hex")}`;
}

// Helper to get key prefix (first 8 chars) for display
export function getKeyPrefix(key: string): string {
  return key.substring(0, 12); // "4man_abc..."
}
