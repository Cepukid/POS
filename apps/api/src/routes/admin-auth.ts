import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { db } from '../lib/db'
import { createSession, destroySession, sessionMiddleware, requireSession, trackSessionActivity } from '../middleware/session'

const adminAuth = new Hono()

// Admin login schema
const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

// Admin registration schema (for seeding/creation by other admins)
const adminCreateSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  department: z.string().optional(),
  permissions: z.array(z.string()).optional(),
})

// Admin login
adminAuth.post('/login', zValidator('json', adminLoginSchema), async (c) => {
  try {
    const { email, password } = c.req.valid('json')

    // Find admin by email
    const admin = await db.admin.findUnique({
      where: { 
        email,
        isActive: true,
      },
    })

    if (!admin) {
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, admin.password)
    if (!isPasswordValid) {
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Create Redis session
    const { sessionId, token } = await createSession(
      {
        adminId: admin.id,
        email: admin.email,
        permissions: admin.permissions as string[],
      },
      'admin',
      {
        userAgent: c.req.header('User-Agent'),
        ipAddress: c.req.header('X-Forwarded-For') || c.req.header('X-Real-IP') || 'unknown',
      }
    )

    // Update login tracking in database
    await db.admin.update({
      where: { id: admin.id },
      data: {
        lastLogin: new Date(),
        loginCount: {
          increment: 1,
        },
      },
    })

    // Track login activity
    await trackSessionActivity(sessionId, {
      action: 'admin_login',
      metadata: { loginCount: admin.loginCount + 1 }
    }, 'admin')

    return c.json({
      success: true,
      data: {
        admin: {
          id: admin.id,
          email: admin.email,
          name: admin.name,
          department: admin.department,
          permissions: admin.permissions,
          lastLogin: new Date(),
          loginCount: admin.loginCount + 1,
        },
        token,
        sessionId,
      },
      message: 'Admin login successful',
    })
  } catch (error) {
    return c.json({ error: 'Login failed' }, 500)
  }
})

// Get current admin info (for session validation) 
adminAuth.get('/me', sessionMiddleware('admin'), requireSession('admin'), async (c) => {
  try {
    const session = c.get('session')
    
    // Get fresh admin data from database
    const admin = await db.admin.findUnique({
      where: { 
        id: session.adminId,
        isActive: true,
      },
    })

    if (!admin) {
      return c.json({ error: 'Admin not found' }, 404)
    }

    return c.json({
      success: true,
      data: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        department: admin.department,
        permissions: admin.permissions,
        lastLogin: admin.lastLogin,
        loginCount: admin.loginCount,
        sessionId: session.sessionId,
        lastActivity: new Date(session.lastActivity),
      },
    })
  } catch (error) {
    return c.json({ error: 'Failed to get admin info' }, 500)
  }
})

// Admin logout
adminAuth.post('/logout', sessionMiddleware('admin'), async (c) => {
  try {
    const session = c.get('session')
    const sessionId = c.get('sessionId')
    
    if (session && sessionId) {
      // Track logout activity
      await trackSessionActivity(sessionId, {
        action: 'admin_logout'
      }, 'admin')
      
      // Destroy session
      await destroySession(sessionId, 'admin')
    }

    return c.json({
      success: true,
      message: 'Admin logout successful',
    })
  } catch (error) {
    // Even if session cleanup fails, consider logout successful
    return c.json({
      success: true,
      message: 'Admin logout successful',
    })
  }
})

// Create admin (for seeding or admin management)
adminAuth.post('/create', zValidator('json', adminCreateSchema), async (c) => {
  try {
    // Note: This should be protected by admin middleware in production
    // or used only for initial seeding
    const { email, password, name, department, permissions } = c.req.valid('json')

    // Check if admin already exists
    const existingAdmin = await db.admin.findUnique({
      where: { email },
    })

    if (existingAdmin) {
      return c.json({ error: 'Admin with this email already exists' }, 400)
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12)

    // Default permissions for new admin
    const defaultPermissions = permissions || [
      'users.read',
      'tenants.read',
      'analytics.read',
    ]

    // Create admin
    const admin = await db.admin.create({
      data: {
        email,
        password: hashedPassword,
        name,
        department,
        permissions: defaultPermissions,
      },
    })

    return c.json({
      success: true,
      data: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        department: admin.department,
        permissions: admin.permissions,
      },
      message: 'Admin created successfully',
    })
  } catch (error) {
    console.error('Admin creation error:', error)
    return c.json({ error: 'Failed to create admin' }, 500)
  }
})

export default adminAuth