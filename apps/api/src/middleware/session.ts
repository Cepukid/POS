import { Context, Next } from 'hono'
import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'
import { SessionManager, CacheManager, CACHE_KEYS } from '../lib/redis'

interface SessionData {
  sessionId: string
  userId?: string
  adminId?: string
  email: string
  permissions?: string[]
  tenantId?: string
  loginTime: number
  lastActivity: number
  userAgent?: string
  ipAddress?: string
}

/**
 * Enhanced session middleware using Redis for session storage
 */
export const sessionMiddleware = (type: 'user' | 'admin' = 'user') => {
  return async (c: Context, next: Next) => {
    const authHeader = c.req.header('Authorization')
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      c.set('session', null)
      await next()
      return
    }

    try {
      const token = authHeader.substring(7)
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any
      
      // Validate token type
      if (decoded.type !== type) {
        c.set('session', null)
        await next()
        return
      }

      // Get session from Redis
      const sessionData = await SessionManager.getSession<SessionData>(decoded.sessionId, type)
      
      if (!sessionData) {
        // Session expired or not found
        c.set('session', null)
        await next()
        return
      }

      // Update last activity
      sessionData.lastActivity = Date.now()
      await SessionManager.setSession(decoded.sessionId, sessionData, type)
      
      // Extend session TTL
      await SessionManager.extendSession(decoded.sessionId, type)
      
      // Set session in context
      c.set('session', sessionData)
      c.set('sessionId', decoded.sessionId)
      
      await next()
    } catch (error) {
      c.set('session', null)
      await next()
    }
  }
}

/**
 * Create a new session and store in Redis
 */
export async function createSession(
  userData: {
    userId?: string
    adminId?: string
    email: string
    permissions?: string[]
    tenantId?: string
  },
  type: 'user' | 'admin' = 'user',
  requestInfo?: {
    userAgent?: string
    ipAddress?: string
  }
): Promise<{ sessionId: string; token: string }> {
  const sessionId = uuidv4()
  const now = Date.now()
  
  const sessionData: SessionData = {
    sessionId,
    ...userData,
    loginTime: now,
    lastActivity: now,
    userAgent: requestInfo?.userAgent,
    ipAddress: requestInfo?.ipAddress,
  }
  
  // Store session in Redis
  await SessionManager.setSession(sessionId, sessionData, type)
  
  // Create JWT token with session reference
  const token = jwt.sign(
    {
      sessionId,
      [type === 'admin' ? 'adminId' : 'userId']: userData.adminId || userData.userId,
      email: userData.email,
      type,
    },
    process.env.JWT_SECRET || 'secret',
    { expiresIn: '8h' }
  )
  
  return { sessionId, token }
}

/**
 * Destroy session
 */
export async function destroySession(
  sessionId: string, 
  type: 'user' | 'admin' = 'user'
): Promise<void> {
  await SessionManager.deleteSession(sessionId, type)
}

/**
 * Get all sessions for a user/admin
 */
export async function getUserSessions(
  userId: string, 
  type: 'user' | 'admin' = 'user'
): Promise<SessionData[]> {
  const sessionIds = await SessionManager.getUserSessions(userId, type)
  const sessions: SessionData[] = []
  
  for (const sessionId of sessionIds) {
    const sessionData = await SessionManager.getSession<SessionData>(sessionId, type)
    if (sessionData) {
      sessions.push(sessionData)
    }
  }
  
  return sessions
}

/**
 * Destroy all sessions for a user/admin
 */
export async function destroyAllUserSessions(
  userId: string, 
  type: 'user' | 'admin' = 'user'
): Promise<number> {
  const sessionIds = await SessionManager.getUserSessions(userId, type)
  
  for (const sessionId of sessionIds) {
    await SessionManager.deleteSession(sessionId, type)
  }
  
  return sessionIds.length
}

/**
 * Require valid session middleware
 */
export const requireSession = (type: 'user' | 'admin' = 'user') => {
  return async (c: Context, next: Next) => {
    const session = c.get('session') as SessionData | null
    
    if (!session) {
      return c.json({ error: 'Authentication required' }, 401)
    }
    
    await next()
  }
}

/**
 * Session activity tracking
 */
export async function trackSessionActivity(
  sessionId: string,
  activity: {
    action: string
    resource?: string
    metadata?: Record<string, any>
  },
  type: 'user' | 'admin' = 'user'
): Promise<void> {
  const activityKey = CacheManager.key('session_activity', type, sessionId)
  const activities = await CacheManager.get<any[]>(activityKey) || []
  
  activities.push({
    ...activity,
    timestamp: Date.now(),
  })
  
  // Keep only last 50 activities
  const limitedActivities = activities.slice(-50)
  
  // Store for 24 hours
  await CacheManager.set(activityKey, limitedActivities, 86400)
}

/**
 * Get session activities
 */
export async function getSessionActivities(
  sessionId: string,
  type: 'user' | 'admin' = 'user'
): Promise<any[]> {
  const activityKey = CacheManager.key('session_activity', type, sessionId)
  return await CacheManager.get<any[]>(activityKey) || []
}