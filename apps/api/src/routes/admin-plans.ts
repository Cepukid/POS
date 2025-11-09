import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../lib/db'
import { requireAdminAuth } from '../middleware/admin-auth'

const adminPlans = new Hono()

// Apply admin authentication middleware to all routes
adminPlans.use('/*', requireAdminAuth)

// Get all plans with subscriber stats
adminPlans.get('/', zValidator('query', z.object({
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
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }
    if (status) {
      where.isActive = status === 'active'
    }

    // Get plans with subscriber counts and revenue
    const [plans, totalCount] = await Promise.all([
      db.plan.findMany({
        where,
        skip,
        take: limitNum,
        include: {
          _count: {
            select: {
              users: true,
              subscriptions: true,
            },
          },
          subscriptions: {
            where: {
              status: 'ACTIVE',
            },
            select: {
              amount: true,
              startDate: true,
              endDate: true,
            },
          },
          users: {
            where: {
              subscriptionStatus: 'ACTIVE',
            },
            select: {
              id: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      db.plan.count({ where }),
    ])

    // Calculate stats for each plan
    const plansWithStats = plans.map(plan => {
      const activeSubscriptions = plan.subscriptions
      const monthlyRevenue = activeSubscriptions.reduce((sum, sub) => sum + Number(sub.amount), 0)
      
      // Calculate yearly revenue (assume monthly subscriptions for now)
      const yearlyRevenue = monthlyRevenue * 12

      return {
        id: plan.id,
        name: plan.name,
        description: plan.description,
        price: Number(plan.price),
        yearlyPrice: plan.yearlyPrice ? Number(plan.yearlyPrice) : null,
        currency: plan.currency,
        billingCycle: plan.billingCycle,
        maxTenants: plan.maxTenants,
        maxStaffPerTenant: plan.maxStaffPerTenant,
        features: Array.isArray(plan.features) ? plan.features : [],
        isActive: plan.isActive,
        isPopular: plan.isPopular,
        createdAt: plan.createdAt.toISOString(),
        stats: {
          subscribersCount: plan._count.users,
          subscriptionsCount: plan._count.subscriptions,
          monthlyRevenue,
          yearlyRevenue,
        },
      }
    })

    return c.json({
      success: true,
      data: {
        plans: plansWithStats,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
      },
    })
  } catch (error) {
    console.error('Error fetching plans:', error)
    return c.json({ success: false, error: 'Failed to fetch plans' }, 500)
  }
})

// Get plan by ID
adminPlans.get('/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    const plan = await db.plan.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            subscriptions: true,
          },
        },
        subscriptions: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 10,
        },
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            subscriptionStatus: true,
            createdAt: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 10,
        },
      },
    })

    if (!plan) {
      return c.json({ success: false, error: 'Plan not found' }, 404)
    }

    const activeSubscriptions = plan.subscriptions.filter(sub => sub.status === 'ACTIVE')
    const monthlyRevenue = activeSubscriptions.reduce((sum, sub) => sum + Number(sub.amount), 0)

    const planDetails = {
      ...plan,
      price: Number(plan.price),
      yearlyPrice: plan.yearlyPrice ? Number(plan.yearlyPrice) : null,
      features: Array.isArray(plan.features) ? plan.features : [],
      stats: {
        subscribersCount: plan._count.users,
        subscriptionsCount: plan._count.subscriptions,
        activeSubscriptionsCount: activeSubscriptions.length,
        monthlyRevenue,
        yearlyRevenue: monthlyRevenue * 12,
      },
      recentSubscriptions: plan.subscriptions.slice(0, 5).map(sub => ({
        id: sub.id,
        amount: Number(sub.amount),
        status: sub.status,
        createdAt: sub.createdAt.toISOString(),
        user: sub.user,
      })),
    }

    return c.json({
      success: true,
      data: planDetails,
    })
  } catch (error) {
    console.error('Error fetching plan:', error)
    return c.json({ success: false, error: 'Failed to fetch plan' }, 500)
  }
})

// Create new plan
adminPlans.post('/', zValidator('json', z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.number().min(0),
  yearlyPrice: z.number().min(0).optional(),
  currency: z.string().default('IDR'),
  billingCycle: z.enum(['MONTHLY', 'YEARLY']).default('MONTHLY'),
  maxTenants: z.number().min(1).optional(),
  maxStaffPerTenant: z.number().min(1).optional(),
  features: z.array(z.string()).default([]),
  isPopular: z.boolean().default(false),
})), async (c) => {
  try {
    const planData = c.req.valid('json')

    const plan = await db.plan.create({
      data: {
        ...planData,
        price: planData.price.toString(),
        yearlyPrice: planData.yearlyPrice?.toString(),
      },
    })

    return c.json({
      success: true,
      data: {
        ...plan,
        price: Number(plan.price),
        yearlyPrice: plan.yearlyPrice ? Number(plan.yearlyPrice) : null,
      },
      message: 'Plan created successfully',
    })
  } catch (error) {
    console.error('Error creating plan:', error)
    return c.json({ success: false, error: 'Failed to create plan' }, 500)
  }
})

// Update plan
adminPlans.patch('/:id', zValidator('json', z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  price: z.number().min(0).optional(),
  yearlyPrice: z.number().min(0).optional(),
  currency: z.string().optional(),
  billingCycle: z.enum(['MONTHLY', 'YEARLY']).optional(),
  maxTenants: z.number().min(1).optional(),
  maxStaffPerTenant: z.number().min(1).optional(),
  features: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  isPopular: z.boolean().optional(),
})), async (c) => {
  try {
    const id = c.req.param('id')
    const updateData = c.req.valid('json')

    // Convert price fields to string for database
    const dbUpdateData: any = { ...updateData }
    if (updateData.price !== undefined) {
      dbUpdateData.price = updateData.price.toString()
    }
    if (updateData.yearlyPrice !== undefined) {
      dbUpdateData.yearlyPrice = updateData.yearlyPrice.toString()
    }

    const plan = await db.plan.update({
      where: { id },
      data: dbUpdateData,
    })

    return c.json({
      success: true,
      data: {
        ...plan,
        price: Number(plan.price),
        yearlyPrice: plan.yearlyPrice ? Number(plan.yearlyPrice) : null,
      },
      message: 'Plan updated successfully',
    })
  } catch (error) {
    console.error('Error updating plan:', error)
    return c.json({ success: false, error: 'Failed to update plan' }, 500)
  }
})

// Delete plan (soft delete by setting isActive to false)
adminPlans.delete('/:id', async (c) => {
  try {
    const id = c.req.param('id')

    // Check if plan has active subscriptions
    const activeSubscriptionsCount = await db.subscription.count({
      where: {
        planId: id,
        status: 'ACTIVE',
      },
    })

    if (activeSubscriptionsCount > 0) {
      return c.json({
        success: false,
        error: 'Cannot delete plan with active subscriptions. Deactivate it instead.',
      }, 400)
    }

    const plan = await db.plan.update({
      where: { id },
      data: { isActive: false },
    })

    return c.json({
      success: true,
      data: plan,
      message: 'Plan deactivated successfully',
    })
  } catch (error) {
    console.error('Error deleting plan:', error)
    return c.json({ success: false, error: 'Failed to delete plan' }, 500)
  }
})

// Get plans analytics summary
adminPlans.get('/analytics/summary', async (c) => {
  try {
    const [
      totalPlans,
      activePlans,
      totalSubscribers,
      revenueData,
    ] = await Promise.all([
      db.plan.count(),
      db.plan.count({ where: { isActive: true } }),
      db.user.count({ where: { subscriptionStatus: 'ACTIVE' } }),
      db.subscription.aggregate({
        where: { status: 'ACTIVE' },
        _sum: { amount: true },
      }),
    ])

    const monthlyRevenue = Number(revenueData._sum.amount || 0)

    return c.json({
      success: true,
      data: {
        totalPlans,
        activePlans,
        inactivePlans: totalPlans - activePlans,
        totalSubscribers,
        monthlyRevenue,
        yearlyRevenue: monthlyRevenue * 12,
      },
    })
  } catch (error) {
    console.error('Error fetching plans analytics:', error)
    return c.json({ success: false, error: 'Failed to fetch analytics' }, 500)
  }
})

export default adminPlans