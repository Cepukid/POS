import { Context, Next } from 'hono'
import { RateLimiter } from '../lib/redis'

interface RateLimitOptions {
  maxRequests: number
  windowSeconds: number
  keyGenerator?: (c: Context) => string
  skipSuccessfulRequests?: boolean
  skipFailedRequests?: boolean
  message?: string
}

/**
 * Rate limiting middleware using Redis
 */
export const rateLimitMiddleware = (options: RateLimitOptions) => {
  const {
    maxRequests,
    windowSeconds,
    keyGenerator = (c) => getDefaultKey(c),
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
    message = 'Too many requests'
  } = options

  return async (c: Context, next: Next) => {
    // Skip rate limiting in development mode
    if (process.env.NODE_ENV !== 'production') {
      await next()
      return
    }
    
    const key = keyGenerator(c)
    
    try {
      // Check rate limit
      const { allowed, remaining, resetTime } = await RateLimiter.checkLimit(
        key, 
        maxRequests, 
        windowSeconds
      )

      // Set rate limit headers
      c.header('X-RateLimit-Limit', maxRequests.toString())
      c.header('X-RateLimit-Remaining', remaining.toString())
      c.header('X-RateLimit-Reset', new Date(resetTime).toISOString())

      if (!allowed) {
        return c.json({
          error: message,
          retryAfter: Math.ceil((resetTime - Date.now()) / 1000)
        }, 429)
      }

      await next()

      // Handle skip options
      const shouldSkip = (
        (skipSuccessfulRequests && c.res.status < 400) ||
        (skipFailedRequests && c.res.status >= 400)
      )

      if (shouldSkip) {
        // If we should skip, decrement the counter
        // This is a simple approach - in production you might want more sophisticated logic
      }

    } catch (error) {
      // If Redis fails, allow the request to proceed
      await next()
    }
  }
}

/**
 * Generate default rate limit key from IP and User-Agent
 */
function getDefaultKey(c: Context): string {
  const ip = c.req.header('X-Forwarded-For') || 
             c.req.header('X-Real-IP') || 
             c.req.header('CF-Connecting-IP') || 
             'unknown'
  
  const userAgent = c.req.header('User-Agent') || 'unknown'
  const route = c.req.path
  
  return `${ip}:${route}:${hashString(userAgent)}`
}

/**
 * Generate rate limit key for authenticated users
 */
export function getAuthenticatedUserKey(c: Context, userId: string): string {
  const route = c.req.path
  return `user:${userId}:${route}`
}

/**
 * Generate rate limit key for admin users
 */
export function getAdminUserKey(c: Context, adminId: string): string {
  const route = c.req.path
  return `admin:${adminId}:${route}`
}

/**
 * Simple string hash function
 */
function hashString(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32-bit integer
  }
  return Math.abs(hash).toString(36)
}

/**
 * Predefined rate limit configurations
 */
export const RATE_LIMITS = {
  // General API limits
  GENERAL: {
    maxRequests: 100,
    windowSeconds: 60, // 100 requests per minute
  },
  
  // Authentication limits
  AUTH_LOGIN: {
    maxRequests: 5,
    windowSeconds: 300, // 5 login attempts per 5 minutes
  },
  
  AUTH_REGISTER: {
    maxRequests: 3,
    windowSeconds: 3600, // 3 registrations per hour
  },
  
  // File upload limits
  FILE_UPLOAD: {
    maxRequests: 10,
    windowSeconds: 60, // 10 uploads per minute
  },
  
  // Search limits
  SEARCH: {
    maxRequests: 30,
    windowSeconds: 60, // 30 searches per minute
  },
  
  // Admin API limits
  ADMIN_GENERAL: {
    maxRequests: 200,
    windowSeconds: 60, // 200 requests per minute for admin
  },
  
  ADMIN_SENSITIVE: {
    maxRequests: 10,
    windowSeconds: 60, // 10 sensitive operations per minute
  },
  
  // Public API limits
  PUBLIC_API: {
    maxRequests: 1000,
    windowSeconds: 3600, // 1000 requests per hour for API keys
  },
} as const

/**
 * Rate limit for login attempts
 */
export const loginRateLimit = rateLimitMiddleware({
  ...RATE_LIMITS.AUTH_LOGIN,
  keyGenerator: (c) => {
    const ip = c.req.header('X-Forwarded-For') || 
               c.req.header('X-Real-IP') || 
               'unknown'
    return `login:${ip}`
  },
  message: 'Too many login attempts. Please try again later.',
})

/**
 * Rate limit for registration
 */
export const registerRateLimit = rateLimitMiddleware({
  ...RATE_LIMITS.AUTH_REGISTER,
  keyGenerator: (c) => {
    const ip = c.req.header('X-Forwarded-For') || 
               c.req.header('X-Real-IP') || 
               'unknown'
    return `register:${ip}`
  },
  message: 'Too many registration attempts. Please try again later.',
})

/**
 * Rate limit for file uploads
 */
export const fileUploadRateLimit = rateLimitMiddleware({
  ...RATE_LIMITS.FILE_UPLOAD,
  keyGenerator: (c) => {
    const session = c.get('session')
    if (session) {
      const userId = session.userId || session.adminId
      return `upload:user:${userId}`
    }
    
    const ip = c.req.header('X-Forwarded-For') || 
               c.req.header('X-Real-IP') || 
               'unknown'
    return `upload:ip:${ip}`
  },
  message: 'Too many file upload requests. Please try again later.',
})

/**
 * General API rate limit
 */
export const generalRateLimit = rateLimitMiddleware({
  ...RATE_LIMITS.GENERAL,
  message: 'Too many requests. Please try again later.',
})

/**
 * Admin API rate limit
 */
export const adminRateLimit = rateLimitMiddleware({
  ...RATE_LIMITS.ADMIN_GENERAL,
  keyGenerator: (c) => {
    const session = c.get('session')
    if (session && session.adminId) {
      return `admin:${session.adminId}`
    }
    
    // Fallback to IP-based limiting
    const ip = c.req.header('X-Forwarded-For') || 
               c.req.header('X-Real-IP') || 
               'unknown'
    return `admin:ip:${ip}`
  },
  message: 'Too many admin requests. Please try again later.',
})

/**
 * Sensitive admin operations rate limit
 */
export const adminSensitiveRateLimit = rateLimitMiddleware({
  ...RATE_LIMITS.ADMIN_SENSITIVE,
  keyGenerator: (c) => {
    const session = c.get('session')
    if (session && session.adminId) {
      return `admin:sensitive:${session.adminId}`
    }
    
    const ip = c.req.header('X-Forwarded-For') || 
               c.req.header('X-Real-IP') || 
               'unknown'
    return `admin:sensitive:ip:${ip}`
  },
  message: 'Too many sensitive operations. Please try again later.',
})