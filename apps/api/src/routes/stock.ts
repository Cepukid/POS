import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { db } from '../lib/db'

const stock = new Hono()

// Get stock movements for a product
stock.get('/movements/:productId', requireAuth, async (c) => {
  try {
    const productId = c.req.param('productId')
    const { page = '1', limit = '20' } = c.req.query()

    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const offset = (pageNum - 1) * limitNum

    const [movements, totalCount] = await Promise.all([
      db.stockMovement.findMany({
        where: { productId },
        include: {
          product: {
            select: {
              name: true,
              sku: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limitNum,
      }),
      db.stockMovement.count({ where: { productId } }),
    ])

    return c.json({
      success: true,
      data: {
        movements,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
      },
    })
  } catch (error) {
    console.error('Get stock movements error:', error)
    return c.json({ error: 'Gagal mengambil riwayat stok' }, 500)
  }
})

// Get stock movements for a tenant
stock.get('/movements/tenant/:tenantId', requireAuth, async (c) => {
  try {
    const tenantId = c.req.param('tenantId')
    const { page = '1', limit = '20', type, productId } = c.req.query()

    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const offset = (pageNum - 1) * limitNum

    const where: any = { tenantId }
    
    if (type) {
      where.type = type
    }
    
    if (productId) {
      where.productId = productId
    }

    const [movements, totalCount] = await Promise.all([
      db.stockMovement.findMany({
        where,
        include: {
          product: {
            select: {
              name: true,
              sku: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limitNum,
      }),
      db.stockMovement.count({ where }),
    ])

    return c.json({
      success: true,
      data: {
        movements,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
      },
    })
  } catch (error) {
    console.error('Get tenant stock movements error:', error)
    return c.json({ error: 'Gagal mengambil riwayat stok' }, 500)
  }
})

// Create stock adjustment
stock.post('/adjust', requireAuth, async (c) => {
  try {
    const body = await c.req.json()
    const { productId, quantity, reason, type = 'ADJUSTMENT' } = body
    const user = c.get('user')

    if (!productId || quantity === undefined) {
      return c.json({ error: 'Product ID dan quantity harus diisi' }, 400)
    }

    // Get current product
    const product = await db.product.findUnique({
      where: { id: productId },
    })

    if (!product) {
      return c.json({ error: 'Produk tidak ditemukan' }, 404)
    }

    // Check if stock tracking is enabled for this product
    if (!product.trackStock) {
      return c.json({ 
        error: 'Stock tracking is disabled for this product. Enable stock tracking in product settings to adjust stock.' 
      }, 400)
    }

    // Calculate new stock
    let newStock: number
    let movementType: string
    let movementQuantity: number

    if (type === 'SET') {
      // Set absolute stock value
      newStock = parseInt(quantity)
      movementQuantity = newStock - product.stock
      movementType = movementQuantity >= 0 ? 'IN' : 'OUT'
      movementQuantity = Math.abs(movementQuantity)
    } else {
      // Relative adjustment
      movementQuantity = Math.abs(parseInt(quantity))
      if (quantity > 0) {
        // Stock in
        newStock = product.stock + movementQuantity
        movementType = 'IN'
      } else {
        // Stock out
        newStock = Math.max(0, product.stock - movementQuantity)
        movementType = 'OUT'
      }
    }

    // Use transaction to ensure consistency
    const result = await db.$transaction(async (tx) => {
      // Update product stock
      const updatedProduct = await tx.product.update({
        where: { id: productId },
        data: { stock: newStock },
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
      })

      // Create stock movement record
      const movement = await tx.stockMovement.create({
        data: {
          productId,
          type: movementType,
          quantity: movementQuantity,
          reason: reason || (type === 'SET' ? 'Manual stock adjustment' : 'Stock adjustment'),
          tenantId: product.tenantId,
          staffId: user?.id,
        },
      })

      return { product: updatedProduct, movement }
    })

    return c.json({
      success: true,
      data: result.product,
      message: `Stok berhasil diubah menjadi ${newStock}`,
    })
  } catch (error) {
    console.error('Stock adjustment error:', error)
    return c.json({ error: 'Gagal mengubah stok' }, 500)
  }
})

// Bulk stock adjustment
stock.post('/bulk-adjust', requireAuth, async (c) => {
  try {
    const body = await c.req.json()
    const { adjustments, reason } = body
    const user = c.get('user')

    if (!Array.isArray(adjustments) || adjustments.length === 0) {
      return c.json({ error: 'Data adjustment tidak valid' }, 400)
    }

    // Validate all adjustments first
    for (const adj of adjustments) {
      if (!adj.productId || adj.quantity === undefined) {
        return c.json({ error: 'Setiap adjustment harus memiliki productId dan quantity' }, 400)
      }
    }

    const results = await db.$transaction(async (tx) => {
      const updatedProducts = []

      for (const adjustment of adjustments) {
        const { productId, quantity, type = 'ADJUSTMENT' } = adjustment

        // Get product
        const product = await tx.product.findUnique({
          where: { id: productId },
        })

        if (!product) {
          throw new Error(`Produk dengan ID ${productId} tidak ditemukan`)
        }

        // Skip non-tracked products
        if (!product.trackStock) {
          continue
        }

        // Calculate new stock
        let newStock: number
        let movementType: string
        let movementQuantity: number

        if (type === 'SET') {
          newStock = parseInt(quantity)
          movementQuantity = newStock - product.stock
          movementType = movementQuantity >= 0 ? 'IN' : 'OUT'
          movementQuantity = Math.abs(movementQuantity)
        } else {
          movementQuantity = Math.abs(parseInt(quantity))
          if (quantity > 0) {
            newStock = product.stock + movementQuantity
            movementType = 'IN'
          } else {
            newStock = Math.max(0, product.stock - movementQuantity)
            movementType = 'OUT'
          }
        }

        // Update product
        const updatedProduct = await tx.product.update({
          where: { id: productId },
          data: { stock: newStock },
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
        })

        // Create movement record
        await tx.stockMovement.create({
          data: {
            productId,
            type: movementType,
            quantity: movementQuantity,
            reason: reason || 'Bulk stock adjustment',
            tenantId: product.tenantId,
            staffId: user?.id,
          },
        })

        updatedProducts.push(updatedProduct)
      }

      return updatedProducts
    })

    return c.json({
      success: true,
      data: results,
      message: `${results.length} produk berhasil diperbarui`,
    })
  } catch (error) {
    console.error('Bulk stock adjustment error:', error)
    return c.json({ error: error instanceof Error ? error.message : 'Gagal melakukan bulk adjustment' }, 500)
  }
})

// Get low stock products
stock.get('/low-stock/:tenantId', requireAuth, async (c) => {
  try {
    const tenantId = c.req.param('tenantId')

    const products = await db.product.findMany({
      where: {
        tenantId,
        isActive: true,
        trackStock: true, // Only include products with stock tracking enabled
        OR: [
          { stock: { lte: db.product.fields.minStock } },
          { stock: 0 },
        ],
      },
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
      orderBy: [
        { stock: 'asc' },
        { name: 'asc' },
      ],
    })

    return c.json({
      success: true,
      data: products,
    })
  } catch (error) {
    console.error('Get low stock error:', error)
    return c.json({ error: 'Gagal mengambil produk stok rendah' }, 500)
  }
})

export default stock