import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../lib/db'
import { requireAuth, requireOwner } from '../middleware/auth'
import { subscriptionMiddleware, requireActiveSubscription, requireFeature, checkPlanLimit, PlanFeature } from '../middleware/subscription'

const tenants = new Hono()

// All tenant routes require authentication and subscription check
tenants.use('*', requireAuth, requireOwner, subscriptionMiddleware())

// Create tenant schema
const createTenantSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
})

// Update tenant schema
const updateTenantSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  settings: z.object({
    logo: z.string().optional(),
    currency: z.string().optional(),
    timezone: z.string().optional(),
    taxEnabled: z.boolean().optional(),
    taxRate: z.number().optional(),
    discountEnabled: z.boolean().optional(),
    maxDiscount: z.number().optional(),
    paymentMethods: z.array(z.string()).optional(),
    receiptFooter: z.string().optional(),
    notifications: z.object({
      lowStock: z.boolean().optional(),
      newOrders: z.boolean().optional(),
      dailyReport: z.boolean().optional(),
    }).optional(),
    pos: z.object({
      showStockAlert: z.boolean().optional(),
      allowNegativeStock: z.boolean().optional(),
      autoGenerateSku: z.boolean().optional(),
      defaultPaymentMethod: z.string().optional(),
    }).optional(),
  }).optional(),
})

// Get all tenants for current user
tenants.get('/', async (c) => {
  const user = c.get('user')

  try {
    const tenants = await db.tenant.findMany({
      where: {
        ownerId: user.id,
        isActive: true,
      },
      include: {
        _count: {
          select: {
            staff: { where: { isActive: true } },
            products: { where: { isActive: true } },
            orders: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return c.json({
      success: true,
      data: tenants.map(tenant => ({
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        email: tenant.email,
        phone: tenant.phone,
        address: tenant.address,
        logo: tenant.logo,
        settings: tenant.settings,
        isActive: tenant.isActive,
        createdAt: tenant.createdAt,
        stats: {
          staffCount: tenant._count.staff,
          productCount: tenant._count.products,
          orderCount: tenant._count.orders,
        },
      })),
      limits: {
        current: tenants.length,
        maximum: user.plan?.maxTenants || 0,
        planName: user.plan?.name,
      },
    })
  } catch (error) {
    console.error('Get tenants error:', error)
    return c.json({ error: 'Failed to fetch tenants' }, 500)
  }
})

// Create new tenant
tenants.post('/', 
  requireActiveSubscription(true), // Allow trial users
  checkPlanLimit('maxTenants', async (c) => {
    const user = c.get('user')
    return await db.tenant.count({
      where: { ownerId: user.id, isActive: true }
    })
  }),
  zValidator('json', createTenantSchema), 
  async (c) => {
  const user = c.get('user')
  const subscription = c.get('subscription')
  const { name, slug, email, phone, address } = c.req.valid('json')

  try {
    // Check if slug is available
    const existingTenant = await db.tenant.findUnique({
      where: { slug },
    })

    if (existingTenant) {
      return c.json({ error: 'Tenant slug already taken' }, 400)
    }

    // Create tenant
    const tenant = await db.tenant.create({
      data: {
        name,
        slug,
        email,
        phone,
        address,
        ownerId: user.id,
        settings: {
          timezone: 'Asia/Jakarta',
          currency: 'IDR',
          taxRate: 0.1,
        },
      },
    })

    return c.json({
      success: true,
      data: tenant,
    })
  } catch (error) {
    console.error('Create tenant error:', error)
    return c.json({ error: 'Failed to create tenant' }, 500)
  }
})

// Get specific tenant
tenants.get('/:id', async (c) => {
  const user = c.get('user')
  const tenantId = c.req.param('id')

  try {
    const tenant = await db.tenant.findFirst({
      where: {
        id: tenantId,
        ownerId: user.id,
        isActive: true,
      },
      include: {
        _count: {
          select: {
            staff: { where: { isActive: true } },
            products: { where: { isActive: true } },
            orders: true,
          },
        },
      },
    })

    if (!tenant) {
      return c.json({ error: 'Tenant not found' }, 404)
    }

    return c.json({
      success: true,
      data: {
        ...tenant,
        stats: {
          staffCount: tenant._count.staff,
          productCount: tenant._count.products,
          orderCount: tenant._count.orders,
        },
      },
    })
  } catch (error) {
    console.error('Get tenant error:', error)
    return c.json({ error: 'Failed to fetch tenant' }, 500)
  }
})

// Update tenant
tenants.put('/:id', zValidator('json', updateTenantSchema), async (c) => {
  const user = c.get('user')
  const tenantId = c.req.param('id')
  const updateData = c.req.valid('json')

  try {
    // Check if tenant exists and belongs to user
    const existingTenant = await db.tenant.findFirst({
      where: {
        id: tenantId,
        ownerId: user.id,
        isActive: true,
      },
    })

    if (!existingTenant) {
      return c.json({ error: 'Tenant not found' }, 404)
    }

    // Prepare update data - merge settings properly
    const finalUpdateData: any = {
      ...updateData,
    }
    
    // If settings are provided, merge with existing settings
    if (updateData.settings) {
      const currentSettings = existingTenant.settings as any || {}
      finalUpdateData.settings = {
        ...currentSettings,
        ...updateData.settings,
        // Ensure nested objects are merged properly
        notifications: {
          ...currentSettings.notifications,
          ...updateData.settings.notifications,
        },
        pos: {
          ...currentSettings.pos,
          ...updateData.settings.pos,
        },
      }
    }

    // Update tenant
    const tenant = await db.tenant.update({
      where: { id: tenantId },
      data: finalUpdateData,
    })

    return c.json({
      success: true,
      data: tenant,
    })
  } catch (error) {
    console.error('Update tenant error:', error)
    return c.json({ error: 'Failed to update tenant' }, 500)
  }
})

// Soft delete tenant
tenants.delete('/:id', async (c) => {
  const user = c.get('user')
  const tenantId = c.req.param('id')

  try {
    // Check if tenant exists and belongs to user
    const existingTenant = await db.tenant.findFirst({
      where: {
        id: tenantId,
        ownerId: user.id,
        isActive: true,
      },
    })

    if (!existingTenant) {
      return c.json({ error: 'Tenant not found' }, 404)
    }

    // Soft delete tenant (set isActive to false)
    await db.tenant.update({
      where: { id: tenantId },
      data: { isActive: false },
    })

    return c.json({
      success: true,
      message: 'Tenant deleted successfully',
    })
  } catch (error) {
    console.error('Delete tenant error:', error)
    return c.json({ error: 'Failed to delete tenant' }, 500)
  }
})

export default tenants