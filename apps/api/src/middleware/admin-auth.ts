import jwt from 'jsonwebtoken'
import { db } from '../lib/db'
import type { Context, Next } from 'hono'

interface AdminJWTPayload {
  adminId: string
  email: string
  type: string
  permissions: string[]
}

// Require admin authentication
export const requireAdminAuth = async (c: Context, next: Next) => {
  try {
    const authHeader = c.req.header('Authorization')
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return c.json({ error: 'Admin authentication required' }, 401)
    }

    const token = authHeader.substring(7)
    const decoded = jwt.verify(
      token, 
      process.env.JWT_SECRET || 'admin-secret'
    ) as AdminJWTPayload

    // Verify this is an admin token
    if (decoded.type !== 'admin') {
      return c.json({ error: 'Admin token required' }, 401)
    }

    // Get fresh admin data from database
    const admin = await db.admin.findUnique({
      where: { 
        id: decoded.adminId,
        isActive: true,
      },
    })

    if (!admin) {
      return c.json({ error: 'Admin not found or inactive' }, 401)
    }

    // Set admin in context for use in handlers
    c.set('admin', {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      department: admin.department,
      permissions: admin.permissions as string[],
      lastLogin: admin.lastLogin,
      loginCount: admin.loginCount,
    })

    await next()
  } catch (error) {
    console.error('Admin auth middleware error:', error)
    return c.json({ error: 'Invalid admin token' }, 401)
  }
}

// Require specific admin permission
export const requireAdminPermission = (permission: string) => {
  return async (c: Context, next: Next) => {
    const admin = c.get('admin')
    
    if (!admin) {
      return c.json({ error: 'Admin authentication required' }, 401)
    }

    const permissions = admin.permissions as string[]
    
    // Check if admin has required permission or is super admin
    if (!permissions.includes(permission) && !permissions.includes('*')) {
      return c.json({ 
        error: `Admin permission required: ${permission}`,
        required: permission,
        current: permissions,
      }, 403)
    }

    await next()
  }
}

// Admin permission constants
export const ADMIN_PERMISSIONS = {
  // User Management
  USERS_READ: 'users.read',
  USERS_WRITE: 'users.write',
  USERS_DELETE: 'users.delete',
  
  // Tenant Management
  TENANTS_READ: 'tenants.read',
  TENANTS_WRITE: 'tenants.write',
  TENANTS_DELETE: 'tenants.delete',
  
  // Plan Management
  PLANS_READ: 'plans.read',
  PLANS_WRITE: 'plans.write',
  PLANS_DELETE: 'plans.delete',
  
  // Analytics
  ANALYTICS_READ: 'analytics.read',
  ANALYTICS_EXPORT: 'analytics.export',
  
  // System Management
  SYSTEM_READ: 'system.read',
  SYSTEM_WRITE: 'system.write',
  
  // Admin Management
  ADMINS_READ: 'admins.read',
  ADMINS_WRITE: 'admins.write',
  ADMINS_DELETE: 'admins.delete',
  
  // Super Admin (all permissions)
  SUPER_ADMIN: '*',
} as const