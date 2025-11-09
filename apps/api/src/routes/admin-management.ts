import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { db } from '../lib/db'
import { requireAdminAuth } from '../middleware/admin-auth'

const adminManagement = new Hono()

// Apply admin authentication middleware to all routes
adminManagement.use('/*', requireAdminAuth)

// Get all admins
adminManagement.get('/', zValidator('query', z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('20'),
  search: z.string().optional(),
  status: z.enum(['active', 'inactive']).optional(),
  department: z.string().optional(),
})), async (c) => {
  try {
    const { page, limit, search, status, department } = c.req.valid('query')
    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const skip = (pageNum - 1) * limitNum

    // Build where clause
    const where: any = {}
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { department: { contains: search, mode: 'insensitive' } },
      ]
    }
    if (status) {
      where.isActive = status === 'active'
    }
    if (department && department !== 'all') {
      where.department = department
    }

    const [admins, totalCount] = await Promise.all([
      db.admin.findMany({
        where,
        skip,
        take: limitNum,
        select: {
          id: true,
          name: true,
          email: true,
          department: true,
          permissions: true,
          lastLogin: true,
          loginCount: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      db.admin.count({ where }),
    ])

    // Get unique departments for filters
    const departments = await db.admin.findMany({
      where: { department: { not: null } },
      select: { department: true },
      distinct: ['department'],
    })

    const formattedAdmins = admins.map(admin => ({
      ...admin,
      permissions: Array.isArray(admin.permissions) ? admin.permissions : [],
      createdAt: admin.createdAt.toISOString(),
      updatedAt: admin.updatedAt.toISOString(),
      lastLogin: admin.lastLogin?.toISOString(),
    }))

    return c.json({
      success: true,
      data: {
        admins: formattedAdmins,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
        filters: {
          departments: departments.map(d => d.department).filter(Boolean),
        },
      },
    })
  } catch (error) {
    console.error('Error fetching admins:', error)
    return c.json({ success: false, error: 'Failed to fetch admins' }, 500)
  }
})

// Get admin by ID
adminManagement.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const admin = await db.admin.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        permissions: true,
        lastLogin: true,
        loginCount: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    if (!admin) {
      return c.json({ success: false, error: 'Admin not found' }, 404)
    }

    return c.json({
      success: true,
      data: {
        ...admin,
        permissions: Array.isArray(admin.permissions) ? admin.permissions : [],
        createdAt: admin.createdAt.toISOString(),
        updatedAt: admin.updatedAt.toISOString(),
        lastLogin: admin.lastLogin?.toISOString(),
      },
    })
  } catch (error) {
    console.error('Error fetching admin:', error)
    return c.json({ success: false, error: 'Failed to fetch admin' }, 500)
  }
})

// Create new admin
adminManagement.post('/', zValidator('json', z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  department: z.string().optional(),
  permissions: z.array(z.string()).default(['users:read']),
})), async (c) => {
  try {
    const { name, email, password, department, permissions } = c.req.valid('json')

    // Check if email already exists
    const existingAdmin = await db.admin.findUnique({
      where: { email },
    })

    if (existingAdmin) {
      return c.json({ success: false, error: 'Email already exists' }, 400)
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12)

    const admin = await db.admin.create({
      data: {
        name,
        email,
        password: hashedPassword,
        department,
        permissions,
      },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        permissions: true,
        isActive: true,
        createdAt: true,
      },
    })

    return c.json({
      success: true,
      data: {
        ...admin,
        permissions: Array.isArray(admin.permissions) ? admin.permissions : [],
        createdAt: admin.createdAt.toISOString(),
      },
      message: 'Admin created successfully',
    })
  } catch (error) {
    console.error('Error creating admin:', error)
    return c.json({ success: false, error: 'Failed to create admin' }, 500)
  }
})

// Update admin
adminManagement.patch('/:id', zValidator('json', z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  department: z.string().optional(),
  permissions: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
})), async (c) => {
  try {
    const id = c.req.param('id')
    const updateData = c.req.valid('json')
    const currentAdminId = c.get('adminId')

    // Prevent admin from deactivating themselves
    if (id === currentAdminId && updateData.isActive === false) {
      return c.json({
        success: false,
        error: 'You cannot deactivate your own account',
      }, 400)
    }

    // Check if email already exists (if updating email)
    if (updateData.email) {
      const existingAdmin = await db.admin.findFirst({
        where: {
          email: updateData.email,
          id: { not: id },
        },
      })

      if (existingAdmin) {
        return c.json({ success: false, error: 'Email already exists' }, 400)
      }
    }

    const admin = await db.admin.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        permissions: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return c.json({
      success: true,
      data: {
        ...admin,
        permissions: Array.isArray(admin.permissions) ? admin.permissions : [],
        createdAt: admin.createdAt.toISOString(),
        updatedAt: admin.updatedAt.toISOString(),
      },
      message: 'Admin updated successfully',
    })
  } catch (error) {
    console.error('Error updating admin:', error)
    return c.json({ success: false, error: 'Failed to update admin' }, 500)
  }
})

// Reset admin password
adminManagement.post('/:id/reset-password', async (c) => {
  try {
    const id = c.req.param('id')
    const currentAdminId = c.get('adminId')

    // Check if admin exists
    const admin = await db.admin.findUnique({
      where: { id },
      select: { name: true, email: true },
    })

    if (!admin) {
      return c.json({ success: false, error: 'Admin not found' }, 404)
    }

    // Generate new random password
    const newPassword = Math.random().toString(36).slice(-12) + Math.random().toString(36).slice(-12)
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    await db.admin.update({
      where: { id },
      data: { password: hashedPassword },
    })

    // In production, you'd send this via email instead of returning it
    return c.json({
      success: true,
      data: {
        newPassword,
        adminName: admin.name,
        adminEmail: admin.email,
      },
      message: 'Password reset successfully',
    })
  } catch (error) {
    console.error('Error resetting password:', error)
    return c.json({ success: false, error: 'Failed to reset password' }, 500)
  }
})

// Delete admin (soft delete)
adminManagement.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    const currentAdminId = c.get('adminId')

    // Prevent admin from deleting themselves
    if (id === currentAdminId) {
      return c.json({
        success: false,
        error: 'You cannot delete your own account',
      }, 400)
    }

    const admin = await db.admin.update({
      where: { id },
      data: { isActive: false },
      select: {
        id: true,
        name: true,
        email: true,
      },
    })

    return c.json({
      success: true,
      data: admin,
      message: 'Admin deactivated successfully',
    })
  } catch (error) {
    console.error('Error deleting admin:', error)
    return c.json({ success: false, error: 'Failed to delete admin' }, 500)
  }
})

// Get admin analytics summary
adminManagement.get('/analytics/summary', async (c) => {
  try {
    const [
      totalAdmins,
      activeAdmins,
      superAdmins,
      departments,
    ] = await Promise.all([
      db.admin.count(),
      db.admin.count({ where: { isActive: true } }),
      db.admin.count({
        where: {
          permissions: {
            array_contains: ['*'],
          },
        },
      }),
      db.admin.findMany({
        where: { department: { not: null } },
        select: { department: true },
        distinct: ['department'],
      }),
    ])

    return c.json({
      success: true,
      data: {
        totalAdmins,
        activeAdmins,
        inactiveAdmins: totalAdmins - activeAdmins,
        superAdmins,
        departmentCount: departments.length,
        departments: departments.map(d => d.department).filter(Boolean),
      },
    })
  } catch (error) {
    console.error('Error fetching admin analytics:', error)
    return c.json({ success: false, error: 'Failed to fetch analytics' }, 500)
  }
})

export default adminManagement