import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { db } from '../lib/db'

const pos = new Hono()

// Apply auth middleware to all routes (staff only)
pos.use('*', requireAuth)

// Schema for creating POS order
const createOrderSchema = z.object({
  items: z.array(z.object({
    productId: z.string(),
    quantity: z.number().min(1),
    unitPrice: z.number().min(0),
  })).min(1),
  paymentMethod: z.enum(['CASH', 'CARD', 'QRIS', 'TRANSFER', 'EWALLET']),
  paymentAmount: z.number().min(0),
  discount: z.number().min(0).default(0),
  tax: z.number().min(0).default(0),
  notes: z.string().optional(),
})

// Create new POS order (transaction)
pos.post('/orders', zValidator('json', createOrderSchema), async (c) => {
  try {
    const auth = c.get('auth')
    
    // Only allow staff to create POS orders
    if (auth.type !== 'staff') {
      return c.json({ error: 'Unauthorized - Staff only' }, 403)
    }

    const staff = c.get('staff')
    const { items, paymentMethod, paymentAmount, discount, tax, notes } = c.req.valid('json')

    // Check if staff has active shift
    const activeShift = await db.shift.findFirst({
      where: {
        staffId: staff.id,
        clockOut: null,
        shiftDate: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
          lte: new Date(new Date().setHours(23, 59, 59, 999)),
        },
      },
    })

    if (!activeShift) {
      return c.json({ error: 'No active shift found' }, 400)
    }

    // Validate products and calculate totals
    let subtotal = 0
    const validatedItems = []

    for (const item of items) {
      const product = await db.product.findUnique({
        where: { 
          id: item.productId,
          tenantId: staff.tenantId,
          isActive: true,
        },
      })

      if (!product) {
        return c.json({ error: `Product ${item.productId} not found` }, 400)
      }

      // Only check stock if tracking is enabled for this product
      if (product.trackStock && product.stock < item.quantity) {
        return c.json({ 
          error: `Insufficient stock for ${product.name}. Available: ${product.stock}, Requested: ${item.quantity}` 
        }, 400)
      }

      const itemTotal = item.unitPrice * item.quantity
      subtotal += itemTotal

      validatedItems.push({
        productId: item.productId,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: itemTotal,
        trackStock: product.trackStock, // Include trackStock info for later use
      })
    }

    const finalTotal = subtotal - discount + tax

    if (paymentAmount < finalTotal) {
      return c.json({ error: 'Insufficient payment amount' }, 400)
    }

    const changeAmount = paymentAmount - finalTotal

    // Generate order number
    const today = new Date()
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '')
    const orderCount = await db.order.count({
      where: {
        tenantId: staff.tenantId,
        createdAt: {
          gte: new Date(today.setHours(0, 0, 0, 0)),
          lte: new Date(today.setHours(23, 59, 59, 999)),
        },
      },
    })
    const orderNumber = `ORD-${dateStr}-${(orderCount + 1).toString().padStart(3, '0')}`

    // Create order with items in transaction
    const order = await db.$transaction(async (tx) => {
      // Create order
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          status: 'COMPLETED',
          subtotal,
          discount,
          tax,
          total: finalTotal,
          paymentMethod,
          paymentAmount,
          changeAmount,
          notes,
          tenantId: staff.tenantId,
          staffId: staff.id,
          shiftId: activeShift.id,
        },
      })

      // Create order items and update stock
      for (const item of validatedItems) {
        await tx.orderItem.create({
          data: {
            orderId: newOrder.id,
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
          },
        })

        // Only update stock and create movements for tracked products
        if (item.trackStock) {
          // Update product stock
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          })

          // Create stock movement record
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              type: 'OUT',
              quantity: item.quantity,
              reason: `Sale - Order ${orderNumber}`,
              reference: newOrder.id,
              tenantId: staff.tenantId,
            },
          })
        }
      }

      return newOrder
    })

    // Fetch complete order with items
    const completeOrder = await db.order.findUnique({
      where: { id: order.id },
      include: {
        orderItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                image: true,
              },
            },
          },
        },
        staff: {
          select: {
            id: true,
            name: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
            settings: true,
          },
        },
      },
    })

    return c.json({
      success: true,
      data: completeOrder,
      message: 'Transaction completed successfully',
    })
  } catch (error) {
    console.error('Create POS order error:', error)
    return c.json({ error: 'Failed to create transaction' }, 500)
  }
})

// Get today's orders for current staff
pos.get('/orders/today', async (c) => {
  try {
    const auth = c.get('auth')
    
    if (auth.type !== 'staff') {
      return c.json({ error: 'Unauthorized - Staff only' }, 403)
    }

    const staff = c.get('staff')
    
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    const orders = await db.order.findMany({
      where: {
        staffId: staff.id,
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
      include: {
        orderItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                image: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    // Calculate summary
    const summary = {
      totalOrders: orders.length,
      totalRevenue: orders.reduce((sum, order) => sum + order.total.toNumber(), 0),
      completedOrders: orders.filter(order => order.status === 'COMPLETED').length,
      cancelledOrders: orders.filter(order => order.status === 'CANCELLED').length,
    }

    return c.json({
      success: true,
      data: {
        orders,
        summary,
      },
    })
  } catch (error) {
    console.error('Get today orders error:', error)
    return c.json({ error: 'Failed to get today orders' }, 500)
  }
})

// Get current shift info
pos.get('/shift/current', async (c) => {
  try {
    const auth = c.get('auth')
    
    if (auth.type !== 'staff') {
      return c.json({ error: 'Unauthorized - Staff only' }, 403)
    }

    const staff = c.get('staff')

    const activeShift = await db.shift.findFirst({
      where: {
        staffId: staff.id,
        clockOut: null,
        shiftDate: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
          lte: new Date(new Date().setHours(23, 59, 59, 999)),
        },
      },
      include: {
        staff: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    })

    if (!activeShift) {
      return c.json({ error: 'No active shift found' }, 404)
    }

    // Get shift statistics
    const shiftStats = await db.order.aggregate({
      where: {
        shiftId: activeShift.id,
        status: 'COMPLETED',
      },
      _count: { id: true },
      _sum: { total: true },
    })

    const currentTime = new Date()
    const hoursWorked = (currentTime.getTime() - activeShift.clockIn.getTime()) / (1000 * 60 * 60)

    return c.json({
      success: true,
      data: {
        shift: activeShift,
        stats: {
          ordersCompleted: shiftStats._count.id || 0,
          totalRevenue: shiftStats._sum.total?.toNumber() || 0,
          hoursWorked: Math.round(hoursWorked * 100) / 100,
          startTime: activeShift.clockIn,
        },
      },
    })
  } catch (error) {
    console.error('Get current shift error:', error)
    return c.json({ error: 'Failed to get current shift' }, 500)
  }
})

// Clock out (end shift)
pos.post('/clock-out', zValidator('json', z.object({
  notes: z.string().optional(),
})), async (c) => {
  try {
    const auth = c.get('auth')
    
    if (auth.type !== 'staff') {
      return c.json({ error: 'Unauthorized - Staff only' }, 403)
    }

    const staff = c.get('staff')
    const { notes } = c.req.valid('json')

    const activeShift = await db.shift.findFirst({
      where: {
        staffId: staff.id,
        clockOut: null,
        shiftDate: {
          gte: new Date(new Date().setHours(0, 0, 0, 0)),
          lte: new Date(new Date().setHours(23, 59, 59, 999)),
        },
      },
    })

    if (!activeShift) {
      return c.json({ error: 'No active shift found' }, 400)
    }

    const clockOutTime = new Date()
    const totalHours = (clockOutTime.getTime() - activeShift.clockIn.getTime()) / (1000 * 60 * 60)

    const updatedShift = await db.$transaction(async (tx) => {
      // Update shift
      const shift = await tx.shift.update({
        where: { id: activeShift.id },
        data: {
          clockOut: clockOutTime,
          totalHours: Math.round(totalHours * 100) / 100,
          notes,
        },
      })

      // Deactivate POS session
      await tx.posSession.updateMany({
        where: { staffId: staff.id },
        data: {
          isActive: false,
          logoutAt: clockOutTime,
        },
      })

      return shift
    })

    // Get shift summary
    const shiftSummary = await db.order.aggregate({
      where: {
        shiftId: activeShift.id,
        status: 'COMPLETED',
      },
      _count: { id: true },
      _sum: { total: true },
    })

    return c.json({
      success: true,
      data: {
        shift: updatedShift,
        summary: {
          ordersCompleted: shiftSummary._count.id || 0,
          totalRevenue: shiftSummary._sum.total?.toNumber() || 0,
          totalHours: updatedShift.totalHours,
          shiftDate: updatedShift.shiftDate,
        },
      },
      message: 'Shift ended successfully',
    })
  } catch (error) {
    console.error('Clock out error:', error)
    return c.json({ error: 'Failed to clock out' }, 500)
  }
})

export default pos