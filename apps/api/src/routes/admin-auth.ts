import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { db } from '../lib/db'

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

    // Update login tracking
    await db.admin.update({
      where: { id: admin.id },
      data: {
        lastLogin: new Date(),
        loginCount: {
          increment: 1,
        },
      },
    })

    // Generate JWT token with admin scope
    const token = jwt.sign(
      {
        adminId: admin.id,
        email: admin.email,
        type: 'admin',
        permissions: admin.permissions,
      },
      process.env.JWT_SECRET || 'admin-secret',
      { expiresIn: '8h' } // Shorter session for security
    )

    return c.json({
      success: true,
      data: {
        admin: {
          id: admin.id,
          email: admin.email,
          name: admin.name,
          department: admin.department,
          permissions: admin.permissions,
          lastLogin: admin.lastLogin,
          loginCount: admin.loginCount,
        },
        token,
      },
      message: 'Admin login successful',
    })
  } catch (error) {
    console.error('Admin login error:', error)
    return c.json({ error: 'Login failed' }, 500)
  }
})

// Get current admin info (for session validation)
adminAuth.get('/me', async (c) => {
  try {
    const authHeader = c.req.header('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return c.json({ error: 'No token provided' }, 401)
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'admin-secret') as any

    if (decoded.type !== 'admin') {
      return c.json({ error: 'Invalid admin token' }, 401)
    }

    // Get fresh admin data
    const admin = await db.admin.findUnique({
      where: { 
        id: decoded.adminId,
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
      },
    })
  } catch (error) {
    console.error('Admin me error:', error)
    return c.json({ error: 'Invalid token' }, 401)
  }
})

// Admin logout (optional - mainly for logging)
adminAuth.post('/logout', async (c) => {
  try {
    const authHeader = c.req.header('Authorization')
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7)
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'admin-secret') as any
      
      if (decoded.type === 'admin') {
        // Could log logout activity here
      }
    }

    return c.json({
      success: true,
      message: 'Admin logout successful',
    })
  } catch (error) {
    // Even if token is invalid, consider logout successful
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