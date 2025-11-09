import Redis from 'ioredis'

// Redis Configuration
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0'),
  retryDelayOnFailover: 100,
  enableReadyCheck: true,
  lazyConnect: true,
  maxRetriesPerRequest: 3,
}

// Create Redis instances
export const redis = new Redis(redisConfig)
export const redisPub = new Redis(redisConfig) // For pub/sub publishing
export const redisSub = new Redis(redisConfig) // For pub/sub subscribing

// Redis connection event handlers
redis.on('connect', () => {
  console.log('✅ Redis connected successfully')
})

redis.on('error', (err) => {
  console.error('❌ Redis connection error:', err)
})

redis.on('ready', () => {
  console.log('🚀 Redis is ready to accept commands')
})

// Cache TTL constants (in seconds)
export const CACHE_TTL = {
  SHORT: 60,           // 1 minute
  MEDIUM: 300,         // 5 minutes  
  LONG: 1800,          // 30 minutes
  VERY_LONG: 3600,     // 1 hour
  DASHBOARD: 120,      // 2 minutes for dashboard data
  SESSION: 28800,      // 8 hours for sessions
  RATE_LIMIT: 60,      // 1 minute for rate limiting
} as const

// Cache key prefixes
export const CACHE_KEYS = {
  SESSION: 'session',
  USER: 'user',
  ADMIN: 'admin', 
  TENANT: 'tenant',
  CATEGORY: 'category',
  PRODUCT: 'product',
  ANALYTICS: 'analytics',
  RATE_LIMIT: 'rate_limit',
  HEALTH: 'health',
} as const

// Helper functions for cache management
export class CacheManager {
  /**
   * Generate cache key with prefix
   */
  static key(prefix: string, ...parts: string[]): string {
    return `${prefix}:${parts.join(':')}`
  }

  /**
   * Set cache with TTL
   */
  static async set(key: string, value: any, ttl: number = CACHE_TTL.MEDIUM): Promise<void> {
    const serialized = JSON.stringify(value)
    await redis.setex(key, ttl, serialized)
  }

  /**
   * Get cache value
   */
  static async get<T = any>(key: string): Promise<T | null> {
    const cached = await redis.get(key)
    if (!cached) return null
    
    try {
      return JSON.parse(cached) as T
    } catch {
      return cached as T
    }
  }

  /**
   * Delete cache key(s)
   */
  static async del(...keys: string[]): Promise<void> {
    if (keys.length > 0) {
      await redis.del(...keys)
    }
  }

  /**
   * Delete keys by pattern
   */
  static async delPattern(pattern: string): Promise<void> {
    const keys = await redis.keys(pattern)
    if (keys.length > 0) {
      await redis.del(...keys)
    }
  }

  /**
   * Check if key exists
   */
  static async exists(key: string): Promise<boolean> {
    const result = await redis.exists(key)
    return result === 1
  }

  /**
   * Set cache with expiration timestamp
   */
  static async setWithExpiry(key: string, value: any, expiryTimestamp: number): Promise<void> {
    const serialized = JSON.stringify(value)
    await redis.set(key, serialized, 'EXAT', expiryTimestamp)
  }

  /**
   * Increment counter with TTL
   */
  static async incr(key: string, ttl?: number): Promise<number> {
    const multi = redis.multi()
    multi.incr(key)
    if (ttl) {
      multi.expire(key, ttl)
    }
    const results = await multi.exec()
    return results?.[0]?.[1] as number || 0
  }

  /**
   * Get TTL of a key
   */
  static async ttl(key: string): Promise<number> {
    return await redis.ttl(key)
  }
}

// Session management
export class SessionManager {
  /**
   * Store session data
   */
  static async setSession(sessionId: string, data: any, type: 'user' | 'admin' = 'user'): Promise<void> {
    const key = CacheManager.key(CACHE_KEYS.SESSION, type, sessionId)
    await CacheManager.set(key, data, CACHE_TTL.SESSION)
  }

  /**
   * Get session data
   */
  static async getSession<T = any>(sessionId: string, type: 'user' | 'admin' = 'user'): Promise<T | null> {
    const key = CacheManager.key(CACHE_KEYS.SESSION, type, sessionId)
    return await CacheManager.get<T>(key)
  }

  /**
   * Delete session
   */
  static async deleteSession(sessionId: string, type: 'user' | 'admin' = 'user'): Promise<void> {
    const key = CacheManager.key(CACHE_KEYS.SESSION, type, sessionId)
    await CacheManager.del(key)
  }

  /**
   * Extend session TTL
   */
  static async extendSession(sessionId: string, type: 'user' | 'admin' = 'user'): Promise<void> {
    const key = CacheManager.key(CACHE_KEYS.SESSION, type, sessionId)
    await redis.expire(key, CACHE_TTL.SESSION)
  }

  /**
   * Get all sessions for a user/admin
   */
  static async getUserSessions(userId: string, type: 'user' | 'admin' = 'user'): Promise<string[]> {
    const pattern = CacheManager.key(CACHE_KEYS.SESSION, type, '*')
    const keys = await redis.keys(pattern)
    const sessions: string[] = []
    
    for (const key of keys) {
      const data = await CacheManager.get(key)
      if (data && (data.userId === userId || data.adminId === userId)) {
        sessions.push(key.split(':').pop() || '')
      }
    }
    
    return sessions
  }
}

// Rate limiting
export class RateLimiter {
  /**
   * Check and increment rate limit
   */
  static async checkLimit(
    identifier: string,
    maxRequests: number = 100,
    windowSeconds: number = 60
  ): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    const key = CacheManager.key(CACHE_KEYS.RATE_LIMIT, identifier)
    const current = await CacheManager.incr(key, windowSeconds)
    
    const remaining = Math.max(0, maxRequests - current)
    const ttl = await CacheManager.ttl(key)
    const resetTime = Date.now() + (ttl * 1000)
    
    return {
      allowed: current <= maxRequests,
      remaining,
      resetTime
    }
  }

  /**
   * Reset rate limit for identifier
   */
  static async resetLimit(identifier: string): Promise<void> {
    const key = CacheManager.key(CACHE_KEYS.RATE_LIMIT, identifier)
    await CacheManager.del(key)
  }
}

// Pub/Sub for real-time features
export class PubSubManager {
  /**
   * Publish message to channel
   */
  static async publish(channel: string, message: any): Promise<void> {
    const serialized = JSON.stringify(message)
    await redisPub.publish(channel, serialized)
  }

  /**
   * Subscribe to channel
   */
  static async subscribe(channel: string, callback: (message: any) => void): Promise<void> {
    redisSub.subscribe(channel)
    redisSub.on('message', (receivedChannel, message) => {
      if (receivedChannel === channel) {
        try {
          const parsed = JSON.parse(message)
          callback(parsed)
        } catch {
          callback(message)
        }
      }
    })
  }

  /**
   * Unsubscribe from channel
   */
  static async unsubscribe(channel: string): Promise<void> {
    await redisSub.unsubscribe(channel)
  }
}

// Health check for Redis
export async function checkRedisHealth(): Promise<{ status: string; latency?: number; error?: string }> {
  try {
    const start = Date.now()
    await redis.ping()
    const latency = Date.now() - start
    
    return {
      status: 'healthy',
      latency
    }
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error'
    }
  }
}

// Graceful shutdown
export async function closeRedisConnections(): Promise<void> {
  try {
    await Promise.all([
      redis.quit(),
      redisPub.quit(),
      redisSub.quit()
    ])
    console.log('✅ Redis connections closed gracefully')
  } catch (error) {
    console.error('❌ Error closing Redis connections:', error)
  }
}

// Initialize Redis connections
export async function initializeRedis(): Promise<boolean> {
  try {
    await redis.connect()
    await redisPub.connect()
    await redisSub.connect()
    
    // Test connection
    await redis.ping()
    
    console.log('✅ Redis initialization completed')
    return true
  } catch (error) {
    console.error('❌ Redis initialization failed:', error)
    return false
  }
}