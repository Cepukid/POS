import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { db } from '../lib/db'

const posSync = new Hono()

// Apply auth middleware to all routes (staff only)
posSync.use('*', requireAuth)

// Schema for bulk order sync
const bulkOrderSchema = z.object({
  orders: z.array(z.object({
    localId: z.string(), // Client-side ID for tracking
    orderNumber: z.string().optional(),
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
    createdAt: z.string(), // ISO timestamp from mobile
  })).min(1),
})

// Bulk sync offline orders
posSync.post('/orders', zValidator('json', bulkOrderSchema), async (c) => {
  try {
    const auth = c.get('auth')
    
    if (auth.type !== 'staff') {
      return c.json({ error: 'Unauthorized - Staff only' }, 403)
    }

    const staff = c.get('staff')
    const { orders } = c.req.valid('json')

    const results = []
    const errors = []

    // Process each order in transaction
    for (const orderData of orders) {
      try {
        const result = await db.$transaction(async (tx) => {
          // Validate products and calculate totals
          let subtotal = 0
          const validatedItems = []

          for (const item of orderData.items) {
            const product = await tx.product.findUnique({
              where: { 
                id: item.productId,
                tenantId: staff.tenantId,
                isActive: true,
              },
            })

            if (!product) {
              throw new Error(`Product ${item.productId} not found`)
            }

            // Only check stock if tracking is enabled for this product
            if (product.trackStock && product.stock < item.quantity) {
              throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock}, Requested: ${item.quantity}`)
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

          const finalTotal = subtotal - orderData.discount + orderData.tax
          const changeAmount = orderData.paymentAmount - finalTotal

          // Generate order number if not provided
          let orderNumber = orderData.orderNumber
          if (!orderNumber) {
            const orderDate = new Date(orderData.createdAt)
            const dateStr = orderDate.toISOString().slice(0, 10).replace(/-/g, '')
            const orderCount = await tx.order.count({
              where: {
                tenantId: staff.tenantId,
                createdAt: {
                  gte: new Date(orderDate.setHours(0, 0, 0, 0)),
                  lte: new Date(orderDate.setHours(23, 59, 59, 999)),
                },
              },
            })
            orderNumber = `ORD-${dateStr}-${(orderCount + 1).toString().padStart(3, '0')}`
          }

          // Find appropriate shift (may need to find or create based on timestamp)
          const orderCreatedAt = new Date(orderData.createdAt)
          const shiftDate = new Date(orderCreatedAt)
          shiftDate.setHours(0, 0, 0, 0)

          let shift = await tx.shift.findFirst({
            where: {
              staffId: staff.id,
              shiftDate,
            },
          })

          // Create shift if doesn't exist (for offline orders)
          if (!shift) {
            shift = await tx.shift.create({
              data: {
                staffId: staff.id,
                tenantId: staff.tenantId,
                clockIn: orderCreatedAt,
                clockOut: orderCreatedAt, // Mark as completed for offline sync
                shiftDate,
                totalHours: 8, // Default hours for offline sync
                notes: 'Offline sync - auto-created shift',
              },
            })
          }

          // Create order
          const newOrder = await tx.order.create({
            data: {
              orderNumber,
              status: 'COMPLETED',
              subtotal,
              discount: orderData.discount,
              tax: orderData.tax,
              total: finalTotal,
              paymentMethod: orderData.paymentMethod,
              paymentAmount: orderData.paymentAmount,
              changeAmount,
              notes: orderData.notes,
              tenantId: staff.tenantId,
              staffId: staff.id,
              shiftId: shift.id,
              createdAt: orderCreatedAt,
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
                  reason: `Offline Sale - Order ${orderNumber}`,
                  reference: newOrder.id,
                  tenantId: staff.tenantId,
                  createdAt: orderCreatedAt,
                },
              })
            }
          }

          return {
            localId: orderData.localId,
            serverId: newOrder.id,
            orderNumber: newOrder.orderNumber,
            status: 'success',
          }
        })

        results.push(result)
      } catch (error) {
        console.error(`Error syncing order ${orderData.localId}:`, error)
        errors.push({
          localId: orderData.localId,
          error: error.message,
          status: 'failed',
        })
      }
    }

    return c.json({
      success: true,
      data: {
        synced: results,
        errors,
        summary: {
          total: orders.length,
          successful: results.length,
          failed: errors.length,
        },
      },
      message: `Synced ${results.length}/${orders.length} orders successfully`,
    })
  } catch (error) {
    console.error('Bulk order sync error:', error)
    return c.json({ error: 'Failed to sync orders' }, 500)
  }
})

// Get products for offline cache
posSync.get('/products/:tenantId', async (c) => {
  try {
    const auth = c.get('auth')
    
    if (auth.type !== 'staff') {
      return c.json({ error: 'Unauthorized - Staff only' }, 403)
    }

    const tenantId = c.req.param('tenantId')
    const { lastSync } = c.req.query()

    // Build where clause for incremental sync
    const where: any = {
      tenantId,
      isActive: true,
    }

    // If lastSync provided, only get updated products
    if (lastSync) {
      where.updatedAt = {
        gte: new Date(lastSync),
      }
    }

    const products = await db.product.findMany({
      where,
      include: {
        category: {
          select: {
            id: true,
            name: true,
            color: true,
            icon: true,
          },
        },
      },
      orderBy: {
        updatedAt: 'desc',
      },
    })

    // Also get categories for complete sync
    const categories = await db.category.findMany({
      where: {
        tenantId,
        isActive: true,
        ...(lastSync ? {
          updatedAt: {
            gte: new Date(lastSync),
          },
        } : {}),
      },
      orderBy: {
        updatedAt: 'desc',
      },
    })

    return c.json({
      success: true,
      data: {
        products,
        categories,
        syncTimestamp: new Date().toISOString(),
        isIncremental: !!lastSync,
      },
    })
  } catch (error) {
    console.error('Get products for sync error:', error)
    return c.json({ error: 'Failed to get products' }, 500)
  }
})

// Get updated stock levels
posSync.get('/stock/:tenantId', async (c) => {
  try {
    const auth = c.get('auth')
    
    if (auth.type !== 'staff') {
      return c.json({ error: 'Unauthorized - Staff only' }, 403)
    }

    const tenantId = c.req.param('tenantId')
    const { lastSync, productIds } = c.req.query()

    const where: any = {
      tenantId,
      isActive: true,
    }

    // If specific product IDs provided
    if (productIds) {
      const ids = productIds.split(',')
      where.id = { in: ids }
    }

    // If lastSync provided, only get recently updated stock
    if (lastSync) {
      where.updatedAt = {
        gte: new Date(lastSync),
      }
    }

    const stockData = await db.product.findMany({
      where,
      select: {
        id: true,
        stock: true,
        minStock: true,
        updatedAt: true,
      },
      orderBy: {
        updatedAt: 'desc',
      },
    })

    return c.json({
      success: true,
      data: {
        stock: stockData,
        syncTimestamp: new Date().toISOString(),
      },
    })
  } catch (error) {
    console.error('Get stock sync error:', error)
    return c.json({ error: 'Failed to get stock data' }, 500)
  }
})

// Sync device status and last activity
posSync.post('/heartbeat', zValidator('json', z.object({
  deviceId: z.string(),
  lastActivity: z.string(),
  batteryLevel: z.number().optional(),
  isOnline: z.boolean().default(true),
})), async (c) => {
  try {
    const auth = c.get('auth')
    
    if (auth.type !== 'staff') {
      return c.json({ error: 'Unauthorized - Staff only' }, 403)
    }

    const staff = c.get('staff')
    const { deviceId, lastActivity, batteryLevel, isOnline } = c.req.valid('json')

    // Update POS session with heartbeat
    await db.posSession.updateMany({
      where: {
        staffId: staff.id,
        deviceId,
      },
      data: {
        lastActivity: new Date(lastActivity),
      },
    })

    // Check for any server-side updates that mobile needs
    const serverUpdates = {
      productsUpdated: false,
      stockUpdated: false,
      configUpdated: false,
    }

    // Check if any products were updated recently (last 5 minutes)
    const recentProductUpdates = await db.product.count({
      where: {
        tenantId: staff.tenantId,
        updatedAt: {
          gte: new Date(Date.now() - 5 * 60 * 1000),
        },
      },
    })

    if (recentProductUpdates > 0) {
      serverUpdates.productsUpdated = true
    }

    return c.json({
      success: true,
      data: {
        serverTime: new Date().toISOString(),
        updates: serverUpdates,
        message: 'Heartbeat received',
      },
    })
  } catch (error) {
    console.error('Heartbeat error:', error)
    return c.json({ error: 'Failed to process heartbeat' }, 500)
  }
})

export default posSync