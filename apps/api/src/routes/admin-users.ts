import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { db } from '../lib/db'
import { requireAdminAuth, requireAdminPermission, ADMIN_PERMISSIONS } from '../middleware/admin-auth'

const adminUsers = new Hono()

// All routes require admin authentication
adminUsers.use('*', requireAdminAuth)

// Get all users with pagination and filtering
adminUsers.get('/', requireAdminPermission(ADMIN_PERMISSIONS.USERS_READ), async (c) => {
  try {
    const { 
      page = '1', 
      limit = '20', 
      search,
      status,
      plan,
    } = c.req.query()

    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const offset = (pageNum - 1) * limitNum

    // Build where clause
    const where: any = {}
    
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ]
    }
    
    if (status) {
      if (status === 'active') {
        where.isActive = true
      } else if (status === 'inactive') {
        where.isActive = false
      }
    }
    
    if (plan && plan !== 'all') {
      where.planId = plan
    }

    // Get users with related data
    const [users, totalCount] = await Promise.all([
      db.user.findMany({
        where,
        include: {
          plan: {
            select: {
              id: true,
              name: true,
              price: true,
            },
          },
          _count: {
            select: {
              tenants: { where: { isActive: true } },
              subscriptions: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limitNum,
      }),
      db.user.count({ where }),
    ])

    // Get plans for filter options
    const plans = await db.plan.findMany({
      select: {
        id: true,
        name: true,
      },
      where: { isActive: true },
    })

    return c.json({
      success: true,
      data: {
        users: users.map(user => ({
          id: user.id,
          email: user.email,
          name: user.name,
          isActive: user.isActive,
          subscriptionStatus: user.subscriptionStatus,
          trialEndsAt: user.trialEndsAt,
          subscriptionEndsAt: user.subscriptionEndsAt,
          createdAt: user.createdAt,
          plan: user.plan,
          stats: {
            tenantsCount: user._count.tenants,
            subscriptionsCount: user._count.subscriptions,
          },
        })),
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
        filters: {
          plans,
        },
      },
    })
  } catch (error) {
    console.error('Admin get users error:', error)
    return c.json({ error: 'Failed to fetch users' }, 500)
  }
})

// Get single user details
adminUsers.get('/:id', requireAdminPermission(ADMIN_PERMISSIONS.USERS_READ), async (c) => {
  try {
    const userId = c.req.param('id')

    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        plan: true,
        tenants: {
          include: {
            _count: {
              select: {
                staff: { where: { isActive: true } },
                products: { where: { isActive: true } },
                orders: true,
              },
            },
          },
        },
        subscriptions: {
          include: {
            plan: {
              select: {
                name: true,
                price: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
    })

    if (!user) {
      return c.json({ error: 'User not found' }, 404)
    }

    return c.json({
      success: true,
      data: {
        ...user,
        // Don't send password hash
        password: undefined,
      },
    })
  } catch (error) {
    console.error('Admin get user details error:', error)
    return c.json({ error: 'Failed to fetch user details' }, 500)
  }
})

// Update user schema
const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  planId: z.string().optional(),
  subscriptionStatus: z.string().optional(),
  isActive: z.boolean().optional(),
  trialEndsAt: z.string().datetime().optional(),
  subscriptionEndsAt: z.string().datetime().optional(),
})

// Update user
adminUsers.put('/:id', requireAdminPermission(ADMIN_PERMISSIONS.USERS_WRITE), zValidator('json', updateUserSchema), async (c) => {
  try {
    const userId = c.req.param('id')
    const updateData = c.req.valid('json')

    // Check if user exists
    const existingUser = await db.user.findUnique({
      where: { id: userId },
    })

    if (!existingUser) {
      return c.json({ error: 'User not found' }, 404)
    }

    // Check if email is being changed and if it's already taken
    if (updateData.email && updateData.email !== existingUser.email) {
      const emailExists = await db.user.findUnique({
        where: { email: updateData.email },
      })
      
      if (emailExists) {
        return c.json({ error: 'Email already in use' }, 400)
      }
    }

    // Update user
    const updatedUser = await db.user.update({
      where: { id: userId },
      data: {
        ...updateData,
        trialEndsAt: updateData.trialEndsAt ? new Date(updateData.trialEndsAt) : undefined,
        subscriptionEndsAt: updateData.subscriptionEndsAt ? new Date(updateData.subscriptionEndsAt) : undefined,
      },
      include: {
        plan: true,
      },
    })

    return c.json({
      success: true,
      data: {
        ...updatedUser,
        password: undefined, // Don't send password hash
      },
      message: 'User updated successfully',
    })
  } catch (error) {
    console.error('Admin update user error:', error)
    return c.json({ error: 'Failed to update user' }, 500)
  }
})

// Reset user password
adminUsers.post('/:id/reset-password', requireAdminPermission(ADMIN_PERMISSIONS.USERS_WRITE), async (c) => {
  try {
    const userId = c.req.param('id')
    
    // Generate random password
    const newPassword = Math.random().toString(36).slice(-12)
    const hashedPassword = await bcrypt.hash(newPassword, 12)

    // Update user password
    await db.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    })

    return c.json({
      success: true,
      data: {
        newPassword, // In production, send this via secure channel
      },
      message: 'Password reset successfully',
    })
  } catch (error) {
    console.error('Admin reset password error:', error)
    return c.json({ error: 'Failed to reset password' }, 500)
  }
})

// Get user analytics
adminUsers.get('/:id/analytics', requireAdminPermission(ADMIN_PERMISSIONS.ANALYTICS_READ), async (c) => {
  try {
    const userId = c.req.param('id')

    // Get user's tenant performance
    const tenants = await db.tenant.findMany({
      where: { ownerId: userId },
      include: {
        _count: {
          select: {
            orders: true,
            staff: { where: { isActive: true } },
            products: { where: { isActive: true } },
          },
        },
      },
    })

    // Get total revenue across all user's tenants
    const totalRevenue = await db.order.aggregate({
      where: {
        tenant: { ownerId: userId },
        status: 'COMPLETED',
      },
      _sum: { total: true },
      _count: { id: true },
    })

    // Get recent orders
    const recentOrders = await db.order.findMany({
      where: {
        tenant: { ownerId: userId },
      },
      include: {
        tenant: { select: { name: true } },
        staff: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    })

    return c.json({
      success: true,
      data: {
        summary: {
          totalTenants: tenants.length,
          totalRevenue: totalRevenue._sum.total || 0,
          totalOrders: totalRevenue._count,
          totalStaff: tenants.reduce((sum, t) => sum + t._count.staff, 0),
          totalProducts: tenants.reduce((sum, t) => sum + t._count.products, 0),
        },
        tenants: tenants.map(tenant => ({
          ...tenant,
          stats: tenant._count,
        })),
        recentOrders,
      },
    })
  } catch (error) {
    console.error('Admin user analytics error:', error)
    return c.json({ error: 'Failed to fetch user analytics' }, 500)
  }
})

// Soft delete user
adminUsers.delete('/:id', requireAdminPermission(ADMIN_PERMISSIONS.USERS_DELETE), async (c) => {
  try {
    const userId = c.req.param('id')

    // Check if user exists
    const existingUser = await db.user.findUnique({
      where: { id: userId },
    })

    if (!existingUser) {
      return c.json({ error: 'User not found' }, 404)
    }

    // Soft delete user (deactivate)
    await db.user.update({
      where: { id: userId },
      data: { isActive: false },
    })

    // Also deactivate all user's tenants
    await db.tenant.updateMany({
      where: { ownerId: userId },
      data: { isActive: false },
    })

    return c.json({
      success: true,
      message: 'User deactivated successfully',
    })
  } catch (error) {
    console.error('Admin delete user error:', error)
    return c.json({ error: 'Failed to deactivate user' }, 500)
  }
})

export default adminUsers