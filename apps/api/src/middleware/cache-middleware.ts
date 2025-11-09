import { Context, Next } from 'hono'
import { CacheManager, CACHE_TTL } from '../lib/redis'

interface CacheOptions {
  ttl?: number
  keyGenerator?: (c: Context) => string | Promise<string>
  condition?: (c: Context) => boolean | Promise<boolean>
  invalidatePatterns?: string[]
  tags?: string[]
}

/**
 * HTTP response caching middleware using Redis
 */
export const cacheMiddleware = (options: CacheOptions = {}) => {
  const {
    ttl = CACHE_TTL.MEDIUM,
    keyGenerator = defaultKeyGenerator,
    condition = () => true,
    invalidatePatterns = [],
    tags = []
  } = options

  return async (c: Context, next: Next) => {
    try {
      // Check if we should cache this request
      const shouldCache = await condition(c)
      if (!shouldCache) {
        await next()
        return
      }

      // Generate cache key
      const cacheKey = typeof keyGenerator === 'function' 
        ? await keyGenerator(c) 
        : keyGenerator

      // Try to get cached response
      const cached = await CacheManager.get(cacheKey)
      if (cached) {
        // Set cache headers
        c.header('X-Cache', 'HIT')
        c.header('X-Cache-Key', cacheKey)
        
        // Return cached response
        return c.json(cached)
      }

      // Continue to actual handler
      await next()

      // Cache the response if it was successful
      if (c.res.status >= 200 && c.res.status < 300) {
        try {
          const responseText = await c.res.text()
          const responseData = JSON.parse(responseText)
          
          // Store in cache with TTL
          await CacheManager.set(cacheKey, responseData, ttl)
          
          // Store cache tags for group invalidation
          if (tags.length > 0) {
            for (const tag of tags) {
              const tagKey = `cache_tag:${tag}`
              const taggedKeys = await CacheManager.get<string[]>(tagKey) || []
              taggedKeys.push(cacheKey)
              await CacheManager.set(tagKey, taggedKeys, ttl + 60) // Keep tags a bit longer
            }
          }
          
          // Set cache headers
          c.header('X-Cache', 'MISS')
          c.header('X-Cache-Key', cacheKey)
          
          // Return the original response
          return c.json(responseData)
        } catch (error) {
          // If caching fails, just return the original response
        }
      }
    } catch (error) {
      // If anything fails, continue without caching
      await next()
    }
  }
}

/**
 * Default cache key generator
 */
function defaultKeyGenerator(c: Context): string {
  const method = c.req.method
  const path = c.req.path
  const query = c.req.query()
  const queryString = Object.keys(query)
    .sort()
    .map(key => `${key}=${query[key]}`)
    .join('&')
    
  return `http_cache:${method}:${path}${queryString ? ':' + queryString : ''}`
}

/**
 * User-specific cache key generator
 */
export function userCacheKeyGenerator(c: Context): string {
  const session = c.get('session')
  const userId = session?.userId || session?.adminId || 'anonymous'
  const method = c.req.method
  const path = c.req.path
  const query = c.req.query()
  const queryString = Object.keys(query)
    .sort()
    .map(key => `${key}=${query[key]}`)
    .join('&')
    
  return `user_cache:${userId}:${method}:${path}${queryString ? ':' + queryString : ''}`
}

/**
 * Tenant-specific cache key generator
 */
export function tenantCacheKeyGenerator(c: Context): string {
  const session = c.get('session')
  const tenantId = session?.tenantId || c.req.param('tenantId') || 'no-tenant'
  const method = c.req.method
  const path = c.req.path
  const query = c.req.query()
  const queryString = Object.keys(query)
    .sort()
    .map(key => `${key}=${query[key]}`)
    .join('&')
    
  return `tenant_cache:${tenantId}:${method}:${path}${queryString ? ':' + queryString : ''}`
}

/**
 * Cache invalidation middleware
 */
export const invalidateCacheMiddleware = (patterns: string[] | ((c: Context) => string[])) => {
  return async (c: Context, next: Next) => {
    await next()
    
    // Only invalidate on successful write operations
    if (c.res.status >= 200 && c.res.status < 300) {
      const method = c.req.method
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
        const invalidationPatterns = typeof patterns === 'function' 
          ? patterns(c) 
          : patterns
          
        for (const pattern of invalidationPatterns) {
          await CacheManager.delPattern(pattern)
        }
      }
    }
  }
}

/**
 * Cache warming middleware
 */
export const cacheWarmingMiddleware = (warmingFunction: (c: Context) => Promise<void>) => {
  return async (c: Context, next: Next) => {
    await next()
    
    // Warm cache in background (don't await)
    warmingFunction(c).catch(error => {
      console.error('Cache warming failed:', error)
    })
  }
}

/**
 * Invalidate cache by tags
 */
export async function invalidateCacheByTags(tags: string[]): Promise<void> {
  for (const tag of tags) {
    const tagKey = `cache_tag:${tag}`
    const taggedKeys = await CacheManager.get<string[]>(tagKey)
    
    if (taggedKeys && taggedKeys.length > 0) {
      await CacheManager.del(...taggedKeys)
      await CacheManager.del(tagKey)
    }
  }
}

/**
 * Predefined cache configurations
 */
export const CACHE_CONFIGS = {
  // Short-lived cache for frequently changing data
  SHORT: {
    ttl: CACHE_TTL.SHORT,
    condition: (c: Context) => c.req.method === 'GET',
  },
  
  // Medium cache for semi-static data
  MEDIUM: {
    ttl: CACHE_TTL.MEDIUM,
    condition: (c: Context) => c.req.method === 'GET',
  },
  
  // Long cache for static data
  LONG: {
    ttl: CACHE_TTL.LONG,
    condition: (c: Context) => c.req.method === 'GET',
  },
  
  // User-specific cache
  USER_SPECIFIC: {
    ttl: CACHE_TTL.MEDIUM,
    keyGenerator: userCacheKeyGenerator,
    condition: (c: Context) => c.req.method === 'GET' && !!c.get('session'),
  },
  
  // Tenant-specific cache
  TENANT_SPECIFIC: {
    ttl: CACHE_TTL.MEDIUM,
    keyGenerator: tenantCacheKeyGenerator,
    condition: (c: Context) => c.req.method === 'GET',
    tags: ['tenant'],
  },
  
  // Analytics cache (shorter TTL for real-time feel)
  ANALYTICS: {
    ttl: CACHE_TTL.DASHBOARD,
    keyGenerator: userCacheKeyGenerator,
    condition: (c: Context) => c.req.method === 'GET',
    tags: ['analytics'],
  },
} as const

/**
 * Quick cache decorator functions
 */
export const shortCache = () => cacheMiddleware(CACHE_CONFIGS.SHORT)
export const mediumCache = () => cacheMiddleware(CACHE_CONFIGS.MEDIUM)
export const longCache = () => cacheMiddleware(CACHE_CONFIGS.LONG)
export const userCache = () => cacheMiddleware(CACHE_CONFIGS.USER_SPECIFIC)
export const tenantCache = () => cacheMiddleware(CACHE_CONFIGS.TENANT_SPECIFIC)
export const analyticsCache = () => cacheMiddleware(CACHE_CONFIGS.ANALYTICS)