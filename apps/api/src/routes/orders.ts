import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { db } from '../lib/db'

const orders = new Hono()

// Get orders by tenant with filtering and pagination
orders.get('/:tenantId', requireAuth, async (c) => {
  try {
    const tenantId = c.req.param('tenantId')
    const { 
      page = '1', 
      limit = '20', 
      status, 
      startDate, 
      endDate, 
      staffId,
      paymentMethod,
      search 
    } = c.req.query()

    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const offset = (pageNum - 1) * limitNum

    // Build where clause
    const where: any = {
      tenantId,
    }

    if (status && status !== 'all') {
      where.status = status
    }

    if (staffId && staffId !== 'all') {
      where.staffId = staffId
    }

    if (paymentMethod && paymentMethod !== 'all') {
      where.paymentMethod = paymentMethod
    }

    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + 'T23:59:59.999Z'),
      }
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
        { staff: { name: { contains: search, mode: 'insensitive' } } },
      ]
    }

    // Get orders with related data
    const [orders, totalCount] = await Promise.all([
      db.order.findMany({
        where,
        include: {
          staff: {
            select: {
              id: true,
              name: true,
            },
          },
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
        orderBy: [
          { createdAt: 'desc' },
        ],
        skip: offset,
        take: limitNum,
      }),
      db.order.count({ where }),
    ])

    // Calculate summary statistics
    const totalRevenue = await db.order.aggregate({
      where: {
        ...where,
        status: 'COMPLETED',
      },
      _sum: {
        total: true,
      },
    })

    // Calculate filtered period stats (if date filters applied, use them; otherwise use today)
    let periodStart: Date, periodEnd: Date
    
    if (startDate && endDate) {
      // Use the filtered date range
      periodStart = new Date(startDate)
      periodStart.setHours(0, 0, 0, 0)
      periodEnd = new Date(endDate)
      periodEnd.setHours(23, 59, 59, 999)
    } else {
      // Default to today
      periodStart = new Date()
      periodStart.setHours(0, 0, 0, 0)
      periodEnd = new Date()
      periodEnd.setHours(23, 59, 59, 999)
    }

    const periodOrders = await db.order.count({
      where: {
        tenantId,
        status: 'COMPLETED',
        createdAt: {
          gte: periodStart,
          lte: periodEnd,
        },
      },
    })

    const periodRevenue = await db.order.aggregate({
      where: {
        tenantId,
        status: 'COMPLETED',
        createdAt: {
          gte: periodStart,
          lte: periodEnd,
        },
      },
      _sum: {
        total: true,
      },
    })

    return c.json({
      success: true,
      data: {
        orders,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
        summary: {
          totalRevenue: totalRevenue._sum.total || 0,
          totalOrders: totalCount,
          todayOrders: periodOrders,
          todayRevenue: periodRevenue._sum.total || 0,
        },
      },
    })
  } catch (error) {
    console.error('Get orders error:', error)
    return c.json({ error: 'Gagal mengambil data transaksi' }, 500)
  }
})

// Get single order by ID
orders.get('/detail/:id', requireAuth, async (c) => {
  try {
    const id = c.req.param('id')

    const order = await db.order.findUnique({
      where: { id },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            slug: true,
            settings: true,
          },
        },
        staff: {
          select: {
            id: true,
            name: true,
          },
        },
        shift: {
          select: {
            id: true,
            shiftDate: true,
          },
        },
        orderItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                image: true,
                categoryId: true,
                category: {
                  select: {
                    name: true,
                    color: true,
                  },
                },
              },
            },
          },
        },
      },
    })

    if (!order) {
      return c.json({ error: 'Transaksi tidak ditemukan' }, 404)
    }

    return c.json({
      success: true,
      data: order,
    })
  } catch (error) {
    console.error('Get order detail error:', error)
    return c.json({ error: 'Gagal mengambil detail transaksi' }, 500)
  }
})

// Update order status (for refunds, cancellations, etc.)
orders.patch('/:id/status', requireAuth, async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { status, notes } = body

    if (!status) {
      return c.json({ error: 'Status harus diisi' }, 400)
    }

    const validStatuses = ['PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED']
    if (!validStatuses.includes(status)) {
      return c.json({ error: 'Status tidak valid' }, 400)
    }

    // Check if order exists
    const existingOrder = await db.order.findUnique({
      where: { id },
      include: {
        orderItems: true,
      },
    })

    if (!existingOrder) {
      return c.json({ error: 'Transaksi tidak ditemukan' }, 404)
    }

    // If changing to refunded, restore stock
    if (status === 'REFUNDED' && existingOrder.status !== 'REFUNDED') {
      // Create stock movements for refund
      for (const item of existingOrder.orderItems) {
        // Restore stock
        await db.product.update({
          where: { id: item.productId },
          data: {
            stock: {
              increment: item.quantity,
            },
          },
        })

        // Create stock movement record
        await db.stockMovement.create({
          data: {
            productId: item.productId,
            type: 'IN',
            quantity: item.quantity,
            reason: `Refund order ${existingOrder.orderNumber}`,
            reference: existingOrder.id,
            tenantId: existingOrder.tenantId,
          },
        })
      }
    }

    const order = await db.order.update({
      where: { id },
      data: {
        status,
        notes: notes ? `${existingOrder.notes || ''}\n${notes}`.trim() : existingOrder.notes,
      },
      include: {
        staff: {
          select: {
            id: true,
            name: true,
          },
        },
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
    })

    return c.json({
      success: true,
      data: order,
      message: `Status transaksi berhasil diubah menjadi ${status}`,
    })
  } catch (error) {
    console.error('Update order status error:', error)
    return c.json({ error: 'Gagal mengubah status transaksi' }, 500)
  }
})

// Get order statistics for dashboard
orders.get('/stats/:tenantId', requireAuth, async (c) => {
  try {
    const tenantId = c.req.param('tenantId')
    const { period = 'today' } = c.req.query()

    let startDate: Date
    let endDate = new Date()

    // Calculate date range based on period
    switch (period) {
      case 'today':
        startDate = new Date()
        startDate.setHours(0, 0, 0, 0)
        endDate.setHours(23, 59, 59, 999)
        break
      case 'week':
        startDate = new Date()
        startDate.setDate(startDate.getDate() - 7)
        break
      case 'month':
        startDate = new Date()
        startDate.setDate(startDate.getDate() - 30)
        break
      case 'year':
        startDate = new Date()
        startDate.setFullYear(startDate.getFullYear() - 1)
        break
      default:
        startDate = new Date()
        startDate.setHours(0, 0, 0, 0)
    }

    const where = {
      tenantId,
      status: 'COMPLETED',
      createdAt: {
        gte: startDate,
        lte: endDate,
      },
    }

    // Get basic stats
    const [totalOrders, revenue, averageOrder] = await Promise.all([
      db.order.count({ where }),
      db.order.aggregate({
        where,
        _sum: { total: true },
      }),
      db.order.aggregate({
        where,
        _avg: { total: true },
      }),
    ])

    // Get top selling products
    const topProducts = await db.orderItem.groupBy({
      by: ['productId', 'productName'],
      where: {
        order: where,
      },
      _sum: {
        quantity: true,
        totalPrice: true,
      },
      _count: {
        id: true,
      },
      orderBy: {
        _sum: {
          quantity: 'desc',
        },
      },
      take: 5,
    })

    // Get payment method breakdown
    const paymentMethods = await db.order.groupBy({
      by: ['paymentMethod'],
      where,
      _count: {
        id: true,
      },
      _sum: {
        total: true,
      },
    })

    return c.json({
      success: true,
      data: {
        totalOrders,
        revenue: revenue._sum.total || 0,
        averageOrder: averageOrder._avg.total || 0,
        topProducts,
        paymentMethods,
        period: {
          start: startDate,
          end: endDate,
          label: period,
        },
      },
    })
  } catch (error) {
    console.error('Get order stats error:', error)
    return c.json({ error: 'Gagal mengambil statistik transaksi' }, 500)
  }
})

export default orders