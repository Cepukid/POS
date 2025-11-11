import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { db } from '../lib/db'

const shifts = new Hono()

// Apply auth middleware to all routes
shifts.use('*', requireAuth)

// Get all shifts by tenant with pagination and filtering
shifts.get('/:tenantId', requireAuth, async (c) => {
  try {
    const tenantId = c.req.param('tenantId')
    const { 
      page = '1', 
      limit = '20', 
      status, 
      staffId, 
      startDate, 
      endDate 
    } = c.req.query()

    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const offset = (pageNum - 1) * limitNum

    // Build where clause
    const where: any = {
      tenantId,
    }

    if (status === 'active') {
      where.clockOut = null
    } else if (status === 'completed') {
      where.clockOut = { not: null }
    }

    if (staffId && staffId !== 'all') {
      where.staffId = staffId
    }

    if (startDate && endDate) {
      where.shiftDate = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      }
    }

    // Get shifts with related data
    const [shifts, totalCount] = await Promise.all([
      db.shift.findMany({
        where,
        include: {
          staff: {
            select: {
              id: true,
              name: true,
              role: true,
            },
          },
          orders: {
            select: {
              id: true,
              total: true,
              status: true,
            },
          },
        },
        orderBy: [
          { shiftDate: 'desc' },
          { clockIn: 'desc' },
        ],
        skip: offset,
        take: limitNum,
      }),
      db.shift.count({ where }),
    ])

    // Calculate summary for each shift
    const shiftsWithSummary = shifts.map(shift => {
      const completedOrders = shift.orders.filter(order => order.status === 'COMPLETED')
      const totalRevenue = completedOrders.reduce((sum, order) => sum + parseFloat(order.total.toString()), 0)
      
      return {
        ...shift,
        summary: {
          totalOrders: completedOrders.length,
          totalRevenue,
          totalHours: shift.totalHours || 0,
        }
      }
    })

    return c.json({
      success: true,
      data: {
        shifts: shiftsWithSummary,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
      },
    })
  } catch (error) {
    console.error('Get shifts error:', error)
    return c.json({ error: 'Gagal mengambil data shift' }, 500)
  }
})

// Get active shifts by tenant
shifts.get('/:tenantId/active', requireAuth, async (c) => {
  try {
    const tenantId = c.req.param('tenantId')

    const activeShifts = await db.shift.findMany({
      where: {
        tenantId,
        clockOut: null, // Active shifts don't have clock out time
      },
      include: {
        staff: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        orders: {
          where: {
            status: 'COMPLETED',
          },
          select: {
            id: true,
            total: true,
          },
        },
      },
      orderBy: {
        clockIn: 'desc',
      },
    })

    // Calculate summary for each active shift
    const activeShiftsWithSummary = activeShifts.map(shift => {
      const totalRevenue = shift.orders.reduce((sum, order) => sum + parseFloat(order.total.toString()), 0)
      const currentHours = (new Date().getTime() - shift.clockIn.getTime()) / (1000 * 60 * 60)
      
      return {
        ...shift,
        summary: {
          totalOrders: shift.orders.length,
          totalRevenue,
          currentHours: Math.round(currentHours * 100) / 100,
        }
      }
    })

    return c.json({
      success: true,
      data: {
        activeShifts: activeShiftsWithSummary,
        count: activeShifts.length,
      },
    })
  } catch (error) {
    console.error('Get active shifts error:', error)
    return c.json({ error: 'Gagal mengambil data shift aktif' }, 500)
  }
})

// Get single shift detail with full statistics
shifts.get('/detail/:id', requireAuth, async (c) => {
  try {
    const id = c.req.param('id')

    const shift = await db.shift.findUnique({
      where: { id },
      include: {
        staff: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        tenant: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        orders: {
          include: {
            orderItems: {
              include: {
                product: {
                  select: {
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    })

    if (!shift) {
      return c.json({ error: 'Shift tidak ditemukan' }, 404)
    }

    // Calculate detailed statistics
    const completedOrders = shift.orders.filter(order => order.status === 'COMPLETED')
    const totalRevenue = completedOrders.reduce((sum, order) => sum + parseFloat(order.total.toString()), 0)
    const averageOrder = completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0

    // Payment method breakdown
    const paymentMethods = completedOrders.reduce((acc, order) => {
      const method = order.paymentMethod || 'UNKNOWN'
      acc[method] = (acc[method] || 0) + parseFloat(order.total.toString())
      return acc
    }, {} as Record<string, number>)

    // Top selling products
    const productSales: Record<string, { name: string, quantity: number, revenue: number }> = {}
    
    completedOrders.forEach(order => {
      order.orderItems.forEach(item => {
        const productName = item.product?.name || 'Unknown Product'
        if (!productSales[productName]) {
          productSales[productName] = { name: productName, quantity: 0, revenue: 0 }
        }
        productSales[productName].quantity += item.quantity
        productSales[productName].revenue += parseFloat(item.totalPrice.toString())
      })
    })

    const topProducts = Object.values(productSales)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5)

    // Calculate actual hours worked
    const actualHours = shift.clockOut 
      ? (shift.clockOut.getTime() - shift.clockIn.getTime()) / (1000 * 60 * 60)
      : (new Date().getTime() - shift.clockIn.getTime()) / (1000 * 60 * 60)

    return c.json({
      success: true,
      data: {
        shift,
        statistics: {
          totalOrders: completedOrders.length,
          totalRevenue,
          averageOrder,
          actualHours: Math.round(actualHours * 100) / 100,
          paymentMethods,
          topProducts,
        },
      },
    })
  } catch (error) {
    console.error('Get shift detail error:', error)
    return c.json({ error: 'Gagal mengambil detail shift' }, 500)
  }
})

// Close shift manually (for admin/supervisor)
shifts.patch('/:id/close', requireAuth, async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { notes } = body

    // Check if shift exists and is active
    const existingShift = await db.shift.findUnique({
      where: { id },
      include: {
        orders: {
          where: {
            status: 'COMPLETED',
          },
        },
      },
    })

    if (!existingShift) {
      return c.json({ error: 'Shift tidak ditemukan' }, 404)
    }

    if (existingShift.clockOut) {
      return c.json({ error: 'Shift sudah ditutup' }, 400)
    }

    const now = new Date()
    const totalHours = (now.getTime() - existingShift.clockIn.getTime()) / (1000 * 60 * 60)

    const updatedShift = await db.shift.update({
      where: { id },
      data: {
        clockOut: now,
        totalHours: parseFloat(totalHours.toFixed(2)),
        notes: notes ? `${existingShift.notes || ''}\n${notes}`.trim() : existingShift.notes,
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

    // Also close any active POS sessions for this shift
    await db.posSession.updateMany({
      where: {
        shiftId: id,
        endTime: null,
      },
      data: {
        endTime: now,
      },
    })

    return c.json({
      success: true,
      data: updatedShift,
      message: 'Shift berhasil ditutup',
    })
  } catch (error) {
    console.error('Close shift error:', error)
    return c.json({ error: 'Gagal menutup shift' }, 500)
  }
})

// Get shift summary statistics for dashboard
shifts.get('/:tenantId/summary', requireAuth, async (c) => {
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
      default:
        startDate = new Date()
        startDate.setHours(0, 0, 0, 0)
    }

    const where = {
      tenantId,
      shiftDate: {
        gte: startDate,
        lte: endDate,
      },
    }

    // Get basic statistics
    const [totalShifts, activeShifts, completedShifts, totalHours] = await Promise.all([
      db.shift.count({ where }),
      db.shift.count({ 
        where: { 
          ...where,
          clockOut: null 
        } 
      }),
      db.shift.count({ 
        where: { 
          ...where,
          clockOut: { not: null } 
        } 
      }),
      db.shift.aggregate({
        where: {
          ...where,
          totalHours: { not: null },
        },
        _sum: { totalHours: true },
      }),
    ])

    return c.json({
      success: true,
      data: {
        totalShifts,
        activeShifts,
        completedShifts,
        totalHours: totalHours._sum.totalHours || 0,
        period: {
          start: startDate,
          end: endDate,
          label: period,
        },
      },
    })
  } catch (error) {
    console.error('Get shift summary error:', error)
    return c.json({ error: 'Gagal mengambil ringkasan shift' }, 500)
  }
})

export default shifts