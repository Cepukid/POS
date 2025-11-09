import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../lib/db'
import { requireAdminAuth } from '../middleware/admin-auth'

const adminTenants = new Hono()

// Apply admin authentication middleware to all routes
adminTenants.use('/*', requireAdminAuth)

// Get all tenants with stats
adminTenants.get('/', zValidator('query', z.object({
  page: z.string().optional().default('1'),
  limit: z.string().optional().default('20'),
  search: z.string().optional(),
  status: z.enum(['active', 'inactive']).optional(),
})), async (c) => {
  try {
    const { page, limit, search, status } = c.req.valid('query')
    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const skip = (pageNum - 1) * limitNum

    // Build where clause
    const where: any = {}
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { slug: { contains: search, mode: 'insensitive' } },
        { owner: { name: { contains: search, mode: 'insensitive' } } },
        { owner: { email: { contains: search, mode: 'insensitive' } } },
      ]
    }
    if (status) {
      where.isActive = status === 'active'
    }

    // Get tenants with owner and stats
    const [tenants, totalCount] = await Promise.all([
      db.tenant.findMany({
        where,
        skip,
        take: limitNum,
        include: {
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          _count: {
            select: {
              products: true,
              orders: true,
              staff: true,
            },
          },
          orders: {
            select: {
              total: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      db.tenant.count({ where }),
    ])

    // Calculate stats for each tenant
    const tenantsWithStats = tenants.map(tenant => {
      const totalRevenue = tenant.orders.reduce((sum, order) => sum + Number(order.total), 0)
      
      return {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        email: tenant.email,
        phone: tenant.phone,
        address: tenant.address,
        isActive: tenant.isActive,
        createdAt: tenant.createdAt.toISOString(),
        owner: tenant.owner,
        stats: {
          productsCount: tenant._count.products,
          ordersCount: tenant._count.orders,
          staffCount: tenant._count.staff,
          totalRevenue,
        },
      }
    })

    return c.json({
      success: true,
      data: {
        tenants: tenantsWithStats,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
      },
    })
  } catch (error) {
    console.error('Error fetching tenants:', error)
    return c.json({ success: false, error: 'Failed to fetch tenants' }, 500)
  }
})

// Get tenant by ID
adminTenants.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const tenant = await db.tenant.findUnique({
      where: { id },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            planId: true,
            subscriptionStatus: true,
            plan: {
              select: {
                id: true,
                name: true,
                price: true,
              },
            },
          },
        },
        _count: {
          select: {
            products: true,
            orders: true,
            staff: true,
            categories: true,
          },
        },
        orders: {
          select: {
            total: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 10,
        },
        staff: {
          select: {
            id: true,
            name: true,
            role: true,
            isActive: true,
          },
        },
      },
    })

    if (!tenant) {
      return c.json({ success: false, error: 'Tenant not found' }, 404)
    }

    const totalRevenue = tenant.orders.reduce((sum, order) => sum + Number(order.total), 0)
    const recentOrders = tenant.orders.slice(0, 5)

    const tenantDetails = {
      ...tenant,
      stats: {
        productsCount: tenant._count.products,
        ordersCount: tenant._count.orders,
        staffCount: tenant._count.staff,
        categoriesCount: tenant._count.categories,
        totalRevenue,
      },
      recentOrders: recentOrders.map(order => ({
        total: Number(order.total),
        createdAt: order.createdAt.toISOString(),
      })),
    }

    return c.json({
      success: true,
      data: tenantDetails,
    })
  } catch (error) {
    console.error('Error fetching tenant:', error)
    return c.json({ success: false, error: 'Failed to fetch tenant' }, 500)
  }
})

// Update tenant status
adminTenants.patch('/:id', zValidator('json', z.object({
  isActive: z.boolean().optional(),
  name: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
})), async (c) => {
  try {
    const id = c.req.param('id')
    const updateData = c.req.valid('json')

    const tenant = await db.tenant.update({
      where: { id },
      data: updateData,
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    })

    return c.json({
      success: true,
      data: tenant,
      message: 'Tenant updated successfully',
    })
  } catch (error) {
    console.error('Error updating tenant:', error)
    return c.json({ success: false, error: 'Failed to update tenant' }, 500)
  }
})

// Get tenant analytics summary
adminTenants.get('/analytics/summary', async (c) => {
  try {
    const [
      totalTenants,
      activeTenants,
      totalProducts,
      totalRevenue,
    ] = await Promise.all([
      db.tenant.count(),
      db.tenant.count({ where: { isActive: true } }),
      db.product.count(),
      db.order.aggregate({
        _sum: {
          total: true,
        },
      }),
    ])

    return c.json({
      success: true,
      data: {
        totalTenants,
        activeTenants,
        inactiveTenants: totalTenants - activeTenants,
        totalProducts,
        totalRevenue: Number(totalRevenue._sum.total || 0),
      },
    })
  } catch (error) {
    console.error('Error fetching tenant analytics:', error)
    return c.json({ success: false, error: 'Failed to fetch analytics' }, 500)
  }
})

export default adminTenants