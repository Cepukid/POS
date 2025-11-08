import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../lib/db'
import { requireAuth, requireOwner } from '../middleware/auth'
import { hashPin } from '../lib/auth'

const staff = new Hono()

// All staff routes require authentication
staff.use('*', requireAuth, requireOwner)

// Create staff schema
const createStaffSchema = z.object({
  name: z.string().min(2),
  pin: z.string().length(6),
  role: z.enum(['CASHIER', 'MANAGER']).optional().default('CASHIER'),
  tenantId: z.string(),
})

// Update staff schema
const updateStaffSchema = z.object({
  name: z.string().min(2).optional(),
  pin: z.string().length(6).optional(),
  role: z.enum(['CASHIER', 'MANAGER']).optional(),
})

// Get staff for specific tenant
staff.get('/:tenantId', async (c) => {
  const user = c.get('user')
  const tenantId = c.req.param('tenantId')

  try {
    // Check if tenant belongs to user
    const tenant = await db.tenant.findFirst({
      where: {
        id: tenantId,
        ownerId: user.id,
        isActive: true,
      },
      include: {
        owner: {
          include: {
            plan: true,
          },
        },
      },
    })

    if (!tenant) {
      return c.json({ error: 'Tenant not found' }, 404)
    }

    // Get all staff for this tenant
    const staffList = await db.staff.findMany({
      where: {
        tenantId: tenantId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        // Don't include PIN in response for security
      },
      orderBy: { createdAt: 'desc' },
    })

    return c.json({
      success: true,
      data: staffList,
      limits: {
        current: staffList.length,
        maximum: tenant.owner.plan?.maxStaffPerTenant || null,
        planName: tenant.owner.plan?.name,
      },
    })
  } catch (error) {
    console.error('Get staff error:', error)
    return c.json({ error: 'Failed to fetch staff' }, 500)
  }
})

// Create new staff
staff.post('/', zValidator('json', createStaffSchema), async (c) => {
  const user = c.get('user')
  const { name, pin, role, tenantId } = c.req.valid('json')

  try {
    // Check if tenant belongs to user
    const tenant = await db.tenant.findFirst({
      where: {
        id: tenantId,
        ownerId: user.id,
        isActive: true,
      },
      include: {
        owner: {
          include: {
            plan: true,
          },
        },
      },
    })

    if (!tenant) {
      return c.json({ error: 'Tenant not found' }, 404)
    }

    // Check staff limits
    const currentStaffCount = await db.staff.count({
      where: {
        tenantId: tenantId,
        isActive: true,
      },
    })

    if (tenant.owner.plan?.maxStaffPerTenant && currentStaffCount >= tenant.owner.plan.maxStaffPerTenant) {
      return c.json({
        error: 'Staff limit exceeded',
        message: `Your current plan allows maximum ${tenant.owner.plan.maxStaffPerTenant} staff per tenant. Please upgrade your plan.`,
      }, 402)
    }

    // Check if name already exists for this tenant
    const existingStaffName = await db.staff.findFirst({
      where: {
        tenantId: tenantId,
        name: name,
        isActive: true,
      },
    })

    if (existingStaffName) {
      return c.json({ error: 'Nama staff sudah ada untuk toko ini' }, 400)
    }

    // Check if PIN already exists for this tenant
    const existingStaffPin = await db.staff.findFirst({
      where: {
        tenantId: tenantId,
        pin: await hashPin(pin),
        isActive: true,
      },
    })

    if (existingStaffPin) {
      return c.json({ error: 'PIN already exists for this tenant' }, 400)
    }

    // Hash PIN
    const hashedPin = await hashPin(pin)

    // Create staff
    const newStaff = await db.staff.create({
      data: {
        name,
        pin: hashedPin,
        role,
        tenantId,
      },
      select: {
        id: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return c.json({
      success: true,
      data: newStaff,
    })
  } catch (error) {
    console.error('Create staff error:', error)
    return c.json({ error: 'Failed to create staff' }, 500)
  }
})

// Update staff
staff.put('/:id', zValidator('json', updateStaffSchema), async (c) => {
  const user = c.get('user')
  const staffId = c.req.param('id')
  const updateData = c.req.valid('json')

  try {
    // Check if staff exists and belongs to user's tenant
    const existingStaff = await db.staff.findFirst({
      where: {
        id: staffId,
        isActive: true,
        tenant: {
          ownerId: user.id,
          isActive: true,
        },
      },
      include: {
        tenant: true,
      },
    })

    if (!existingStaff) {
      return c.json({ error: 'Staff not found' }, 404)
    }

    // Check if name already exists for this tenant (excluding current staff)
    if (updateData.name) {
      const nameExists = await db.staff.findFirst({
        where: {
          tenantId: existingStaff.tenantId,
          name: updateData.name,
          isActive: true,
          id: { not: staffId },
        },
      })

      if (nameExists) {
        return c.json({ error: 'Nama staff sudah ada untuk toko ini' }, 400)
      }
    }

    // If updating PIN, hash it and check uniqueness
    if (updateData.pin) {
      const hashedPin = await hashPin(updateData.pin)
      
      // Check if new PIN already exists for this tenant (excluding current staff)
      const pinExists = await db.staff.findFirst({
        where: {
          tenantId: existingStaff.tenantId,
          pin: hashedPin,
          isActive: true,
          id: { not: staffId },
        },
      })

      if (pinExists) {
        return c.json({ error: 'PIN already exists for this tenant' }, 400)
      }

      updateData.pin = hashedPin
    }

    // Update staff
    const updatedStaff = await db.staff.update({
      where: { id: staffId },
      data: updateData,
      select: {
        id: true,
        name: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    return c.json({
      success: true,
      data: updatedStaff,
    })
  } catch (error) {
    console.error('Update staff error:', error)
    return c.json({ error: 'Failed to update staff' }, 500)
  }
})

// Soft delete staff
staff.delete('/:id', async (c) => {
  const user = c.get('user')
  const staffId = c.req.param('id')

  try {
    // Check if staff exists and belongs to user's tenant
    const existingStaff = await db.staff.findFirst({
      where: {
        id: staffId,
        isActive: true,
        tenant: {
          ownerId: user.id,
          isActive: true,
        },
      },
    })

    if (!existingStaff) {
      return c.json({ error: 'Staff not found' }, 404)
    }

    // Soft delete staff (set isActive to false)
    await db.staff.update({
      where: { id: staffId },
      data: { isActive: false },
    })

    return c.json({
      success: true,
      message: 'Staff deleted successfully',
    })
  } catch (error) {
    console.error('Delete staff error:', error)
    return c.json({ error: 'Failed to delete staff' }, 500)
  }
})

export default staff