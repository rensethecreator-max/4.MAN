import Redis from "ioredis";

// Singleton Redis connections
let redisConnection: Redis | null = null;
let queueConnection: Redis | null = null;
let eventsConnection: Redis | null = null;

// Queue status cache
interface QueueStatusCache {
  enabled: boolean;
  timestamp: number;
  checkAttempts: number;
}

let queueStatusCache: QueueStatusCache | null = null;
const CACHE_TTL_MS = 30000; // 30 seconds
const CACHE_BACKOFF_MS = 5000; // 5 seconds after consecutive failures

// Error tracking to suppress spam
let lastErrorLogged: number = 0;
let consecutiveErrors: number = 0;
const ERROR_LOG_INTERVAL_MS = 60000; // Only log errors once per minute

function shouldLogError(): boolean {
  const now = Date.now();
  if (now - lastErrorLogged > ERROR_LOG_INTERVAL_MS) {
    lastErrorLogged = now;
    return true;
  }
  return false;
}

// Invalidate queue cache immediately when Redis connection fails
export function invalidateQueueCache(): void {
  if (queueStatusCache && queueStatusCache.enabled) {
    console.warn("[Queue] Redis error detected - invalidating queue cache, falling back to manual processing");
    queueStatusCache = { enabled: false, timestamp: Date.now(), checkAttempts: 0 };
  }
}

// Check if Redis is available with caching and backoff
export async function isQueueEnabled(): Promise<boolean> {
  const now = Date.now();
  
  // Return cached value if still valid
  if (queueStatusCache) {
    const age = now - queueStatusCache.timestamp;
    const ttl = queueStatusCache.enabled ? CACHE_TTL_MS : CACHE_BACKOFF_MS;
    
    if (age < ttl) {
      return queueStatusCache.enabled;
    }
  }
  
  // Perform actual connectivity test
  const redisUrl = process.env.REDIS_URL;
  
  const testRedis = redisUrl 
    ? new Redis(redisUrl, {
        lazyConnect: true,
        retryStrategy: () => null,
        enableReadyCheck: false,
        maxRetriesPerRequest: 1,
        connectTimeout: 3000,
      })
    : new Redis({
        host: "localhost",
        port: 6379,
        lazyConnect: true,
        retryStrategy: () => null,
        enableReadyCheck: false,
        maxRetriesPerRequest: 1,
        connectTimeout: 3000,
      });

  testRedis.on('error', () => {});

  try {
    await testRedis.connect();
    await testRedis.ping();
    await testRedis.quit();
    
    // Success - cache and reset error count
    queueStatusCache = { enabled: true, timestamp: now, checkAttempts: 0 };
    consecutiveErrors = 0;
    
    return true;
  } catch (error) {
    try {
      await testRedis.quit();
    } catch {}
    
    // Failure - cache with backoff
    consecutiveErrors++;
    const attempts = queueStatusCache?.checkAttempts ?? 0;
    queueStatusCache = { enabled: false, timestamp: now, checkAttempts: attempts + 1 };
    
    // Log only first error or once per minute
    if (consecutiveErrors === 1 || shouldLogError()) {
      console.log("[Queue] Redis unavailable - queue system disabled (using fallback)");
    }
    
    return false;
  }
}

// Get or create singleton Redis connection for BullMQ Queue
export function getQueueConnection(): Redis {
  if (!queueConnection) {
    const redisUrl = process.env.REDIS_URL;
    
    if (redisUrl) {
      queueConnection = new Redis(redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        retryStrategy(times) {
          if (times > 3) {
            if (shouldLogError()) {
              console.error("[Queue] Redis connection failed after 3 retries");
            }
            return null;
          }
          return Math.min(times * 200, 2000);
        },
      });
    } else {
      queueConnection = new Redis({
        host: "localhost",
        port: 6379,
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        lazyConnect: true,
        retryStrategy: () => null,
        showFriendlyErrorStack: false,
      });
    }

    queueConnection.on('error', () => {
      invalidateQueueCache();
      queueConnection?.disconnect();
      queueConnection = null;
    });
  }
  
  return queueConnection;
}

// Get or create singleton Redis connection for BullMQ Events
export function getEventsConnection(): Redis {
  if (!eventsConnection) {
    const redisUrl = process.env.REDIS_URL;
    
    if (redisUrl) {
      eventsConnection = new Redis(redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        retryStrategy(times) {
          if (times > 3) {
            return null;
          }
          return Math.min(times * 200, 2000);
        },
      });
    } else {
      eventsConnection = new Redis({
        host: "localhost",
        port: 6379,
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        lazyConnect: true,
        retryStrategy: () => null,
        showFriendlyErrorStack: false,
      });
    }

    eventsConnection.on('error', () => {
      invalidateQueueCache();
      eventsConnection?.disconnect();
      eventsConnection = null;
    });
  }
  
  return eventsConnection;
}

// Get or create singleton Redis connection for rate limiting
export function getRedisClient(): Redis {
  if (!redisConnection) {
    const redisUrl = process.env.REDIS_URL;
    
    if (redisUrl) {
      redisConnection = new Redis(redisUrl, {
        maxRetriesPerRequest: 3,
        enableReadyCheck: false,
        retryStrategy(times) {
          if (times > 3) {
            return null;
          }
          return Math.min(times * 200, 2000);
        },
      });
    } else {
      redisConnection = new Redis({
        host: "localhost",
        port: 6379,
        maxRetriesPerRequest: 3,
        enableReadyCheck: false,
        retryStrategy(times) {
          if (times > 3) {
            return null;
          }
          return Math.min(times * 200, 2000);
        },
      });
    }

    redisConnection.on('error', (err) => {
      invalidateQueueCache();
      if (shouldLogError()) {
        console.error("[RateLimiter] Redis error:", err.message);
      }
      redisConnection?.disconnect();
      redisConnection = null;
    });
  }
  
  return redisConnection;
}

// Close all Redis connections gracefully
export async function closeRedisConnections(): Promise<void> {
  const connections = [
    { name: 'RateLimiter', client: redisConnection },
    { name: 'Queue', client: queueConnection },
    { name: 'Events', client: eventsConnection },
  ];

  for (const { name, client } of connections) {
    if (client) {
      try {
        await client.quit();
        console.log(`[${name}] Redis connection closed`);
      } catch (error) {
        console.error(`[${name}] Error closing Redis connection:`, error);
      }
    }
  }

  redisConnection = null;
  queueConnection = null;
  eventsConnection = null;
  queueStatusCache = null;
}

// Queue configuration
export const QUEUE_CONFIG = {
  // Queue name
  QUEUE_NAME: "publish-jobs",
  
  // Worker concurrency (number of jobs processed in parallel)
  CONCURRENCY: 5,
  
  // Job options
  JOB_OPTIONS: {
    // Remove completed jobs after 24 hours
    removeOnComplete: {
      age: 24 * 3600, // seconds
      count: 1000, // keep last 1000
    },
    // Keep failed jobs for 7 days
    removeOnFail: {
      age: 7 * 24 * 3600, // seconds
    },
    // Retry configuration
    attempts: 3,
    backoff: {
      type: "exponential" as const,
      delay: 1000, // 1 second base delay
    },
  },
  
  // Rate limiting configuration (per engine)
  RATE_LIMIT: {
    // Check rate limits every 10 seconds
    CHECK_INTERVAL_MS: 10000,
    // Time window for rate limiting (1 hour in ms)
    HOUR_MS: 60 * 60 * 1000,
    // Day in ms
    DAY_MS: 24 * 60 * 60 * 1000,
  },
};

// Redis-based rate limiter (shared across worker instances)
export class RedisRateLimiter {
  private redis: Redis;
  
  constructor() {
    this.redis = getRedisClient();
  }
  
  // Generate Redis keys for rate limiting
  private getHourlyKey(engineId: string): string {
    return `rate:engine:${engineId}:hourly`;
  }
  
  private getDailyKey(engineId: string): string {
    return `rate:engine:${engineId}:daily`;
  }
  
  // Check if engine can process a job
  async canProcess(engineId: string, rateLimitPerHour: number, maxDailyPosts: number): Promise<{ allowed: boolean; delayMs?: number; reason?: string }> {
    try {
      const hourlyKey = this.getHourlyKey(engineId);
      const dailyKey = this.getDailyKey(engineId);
      
      // Get current counts from Redis
      const [hourlyCount, dailyCount] = await Promise.all([
        this.redis.get(hourlyKey),
        this.redis.get(dailyKey),
      ]);
      
      const hourly = parseInt(hourlyCount || '0', 10);
      const daily = parseInt(dailyCount || '0', 10);
      
      // Check hourly limit
      if (hourly >= rateLimitPerHour) {
        const ttl = await this.redis.ttl(hourlyKey);
        const delayMs = ttl > 0 ? ttl * 1000 : QUEUE_CONFIG.RATE_LIMIT.HOUR_MS;
        return { 
          allowed: false, 
          delayMs, 
          reason: `Hourly limit (${rateLimitPerHour}) exceeded. Resets in ${Math.ceil(delayMs / 1000)}s` 
        };
      }
      
      // Check daily limit
      if (daily >= maxDailyPosts) {
        const ttl = await this.redis.ttl(dailyKey);
        const delayMs = ttl > 0 ? ttl * 1000 : QUEUE_CONFIG.RATE_LIMIT.DAY_MS;
        return { 
          allowed: false, 
          delayMs, 
          reason: `Daily limit (${maxDailyPosts}) exceeded. Resets in ${Math.ceil(delayMs / 3600000)}h` 
        };
      }
      
      return { allowed: true };
    } catch (error) {
      console.error("[RateLimiter] Error checking rate limits:", error);
      // On Redis error, fail open to not block jobs
      return { allowed: true };
    }
  }
  
  // Increment counters after successful processing
  async increment(engineId: string): Promise<void> {
    try {
      const hourlyKey = this.getHourlyKey(engineId);
      const dailyKey = this.getDailyKey(engineId);
      
      // Use pipeline for atomic operations
      const pipeline = this.redis.pipeline();
      
      // Increment hourly counter with TTL
      pipeline.incr(hourlyKey);
      pipeline.expire(hourlyKey, Math.ceil(QUEUE_CONFIG.RATE_LIMIT.HOUR_MS / 1000));
      
      // Increment daily counter with TTL
      pipeline.incr(dailyKey);
      pipeline.expire(dailyKey, Math.ceil(QUEUE_CONFIG.RATE_LIMIT.DAY_MS / 1000));
      
      await pipeline.exec();
    } catch (error) {
      console.error("[RateLimiter] Error incrementing rate limits:", error);
      // Don't throw - logging the error is sufficient
    }
  }
  
  // Get current counts for an engine
  async getCounts(engineId: string): Promise<{ hourly: number; daily: number }> {
    try {
      const hourlyKey = this.getHourlyKey(engineId);
      const dailyKey = this.getDailyKey(engineId);
      
      const [hourlyCount, dailyCount] = await Promise.all([
        this.redis.get(hourlyKey),
        this.redis.get(dailyKey),
      ]);
      
      return {
        hourly: parseInt(hourlyCount || '0', 10),
        daily: parseInt(dailyCount || '0', 10),
      };
    } catch (error) {
      console.error("[RateLimiter] Error getting rate limit counts:", error);
      return { hourly: 0, daily: 0 };
    }
  }
}

// Global rate limiter instance
export const rateLimiter = new RedisRateLimiter();
