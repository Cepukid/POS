import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { db } from '../lib/db'
import { subscriptionMiddleware, requireActiveSubscription, checkPlanLimit, PlanFeature, requireFeature } from '../middleware/subscription'

const products = new Hono()

// Apply middleware to all routes
products.use('*', requireAuth, subscriptionMiddleware())

// Get products by tenant
products.get('/:tenantId', requireActiveSubscription(true), async (c) => {
  try {
    const tenantId = c.req.param('tenantId')
    const { categoryId, search, page = '1', limit = '50' } = c.req.query()

    const pageNum = parseInt(page)
    const limitNum = parseInt(limit)
    const offset = (pageNum - 1) * limitNum

    // Build where clause
    const where: any = {
      tenantId,
      isActive: true,
    }

    if (categoryId && categoryId !== 'all') {
      where.categoryId = categoryId
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ]
    }

    // Get products with category info
    const [products, totalCount] = await Promise.all([
      db.product.findMany({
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
        orderBy: [
          { name: 'asc' },
        ],
        skip: offset,
        take: limitNum,
      }),
      db.product.count({ where }),
    ])

    return c.json({
      success: true,
      data: {
        products,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages: Math.ceil(totalCount / limitNum),
        },
      },
    })
  } catch (error) {
    console.error('Get products error:', error)
    return c.json({ error: 'Gagal mengambil data produk' }, 500)
  }
})

// Get single product by ID
products.get('/detail/:id', requireAuth, async (c) => {
  try {
    const id = c.req.param('id')

    const product = await db.product.findUnique({
      where: { id },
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

    if (!product) {
      return c.json({ error: 'Produk tidak ditemukan' }, 404)
    }

    return c.json({
      success: true,
      data: product,
    })
  } catch (error) {
    console.error('Get product error:', error)
    return c.json({ error: 'Gagal mengambil data produk' }, 500)
  }
})

// Schema for creating product
const createProductSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  sku: z.string().optional(),
  price: z.number().min(0),
  cost: z.number().min(0).optional(),
  stock: z.number().min(0).default(0),
  minStock: z.number().min(0).default(0),
  trackStock: z.boolean().default(false),
  categoryId: z.string().optional(),
  tenantId: z.string(),
  image: z.string().optional(),
})

// Create new product
products.post('/', zValidator('json', createProductSchema), requireAuth, async (c) => {
  try {
    const { name, description, sku, price, cost, stock, minStock, trackStock, categoryId, tenantId, image } = c.req.valid('json')

    // Check if SKU already exists for this tenant
    if (sku) {
      const existingSku = await db.product.findFirst({
        where: {
          sku,
          tenantId,
        },
      })

      if (existingSku) {
        return c.json({ error: 'SKU sudah digunakan' }, 400)
      }
    }

    // Check if product name already exists for this tenant
    const existingName = await db.product.findFirst({
      where: {
        name,
        tenantId,
      },
    })

    if (existingName) {
      return c.json({ error: 'Nama produk sudah digunakan' }, 400)
    }

    const product = await db.product.create({
      data: {
        name,
        description: description || null,
        sku: sku || null,
        price: typeof price === 'number' ? price : parseFloat(price?.toString() || '0') || 0,
        cost: cost ? (typeof cost === 'number' ? cost : parseFloat(cost.toString())) : null,
        stock: stock !== undefined ? (typeof stock === 'number' ? stock : parseInt(stock)) : 0,
        minStock: minStock !== undefined ? (typeof minStock === 'number' ? minStock : parseInt(minStock)) : 5,
        trackStock: trackStock !== undefined ? trackStock : false,
        categoryId: categoryId || null,
        tenantId,
        image: image || null,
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
    })

    return c.json({
      success: true,
      data: product,
    })
  } catch (error) {
    console.error('Create product error:', error)
    return c.json({ error: 'Gagal membuat produk' }, 500)
  }
})

// Schema for updating product
const updateProductSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  sku: z.string().optional(),
  price: z.number().min(0).optional(),
  cost: z.number().min(0).optional(),
  stock: z.number().min(0).optional(),
  minStock: z.number().min(0).optional(),
  trackStock: z.boolean().optional(),
  categoryId: z.string().optional(),
  image: z.string().nullable().optional(),
})

// Update product
products.put('/:id', zValidator('json', updateProductSchema), requireAuth, async (c) => {
  try {
    const id = c.req.param('id')
    const { name, description, sku, price, cost, stock, minStock, trackStock, categoryId, image } = c.req.valid('json')

    // Check if product exists
    const existingProduct = await db.product.findUnique({
      where: { id },
    })

    if (!existingProduct) {
      return c.json({ error: 'Produk tidak ditemukan' }, 404)
    }

    // Check if SKU already exists for this tenant (excluding current product)
    if (sku) {
      const existingSku = await db.product.findFirst({
        where: {
          sku,
          tenantId: existingProduct.tenantId,
          id: { not: id },
        },
      })

      if (existingSku) {
        return c.json({ error: 'SKU sudah digunakan' }, 400)
      }
    }

    // Check if product name already exists for this tenant (excluding current product)
    if (name !== existingProduct.name) {
      const existingName = await db.product.findFirst({
        where: {
          name,
          tenantId: existingProduct.tenantId,
          id: { not: id },
        },
      })

      if (existingName) {
        return c.json({ error: 'Nama produk sudah digunakan' }, 400)
      }
    }

    const product = await db.product.update({
      where: { id },
      data: {
        name: name || existingProduct.name,
        description: description !== undefined ? description || null : existingProduct.description,
        sku: sku !== undefined ? sku || null : existingProduct.sku,
        price: price !== undefined ? (typeof price === 'number' ? price : parseFloat(price.toString())) : existingProduct.price,
        cost: cost !== undefined ? (cost ? (typeof cost === 'number' ? cost : parseFloat(cost.toString())) : null) : existingProduct.cost,
        // Don't update stock/minStock from product edit - these should only be updated via stock management
        stock: existingProduct.stock,
        minStock: existingProduct.minStock,
        trackStock: trackStock !== undefined ? trackStock : existingProduct.trackStock,
        categoryId: categoryId !== undefined ? categoryId || null : existingProduct.categoryId,
        image: image !== undefined ? image || null : existingProduct.image,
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
    })

    return c.json({
      success: true,
      data: product,
    })
  } catch (error) {
    console.error('Update product error:', error)
    return c.json({ error: 'Gagal mengubah produk' }, 500)
  }
})

// Delete product
products.delete('/:id', requireAuth, async (c) => {
  try {
    const id = c.req.param('id')

    // Check if product exists
    const product = await db.product.findUnique({
      where: { id },
    })

    if (!product) {
      return c.json({ error: 'Produk tidak ditemukan' }, 404)
    }

    // Check if product is used in any orders
    const orderItems = await db.orderItem.findFirst({
      where: { productId: id },
    })

    if (orderItems) {
      // Soft delete - just mark as inactive
      await db.product.update({
        where: { id },
        data: { isActive: false },
      })
    } else {
      // Hard delete if not used in orders
      await db.product.delete({
        where: { id },
      })
    }

    return c.json({
      success: true,
      message: 'Produk berhasil dihapus',
    })
  } catch (error) {
    console.error('Delete product error:', error)
    return c.json({ error: 'Gagal menghapus produk' }, 500)
  }
})

// Update product stock
products.patch('/:id/stock', requireAuth, async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { stock } = body

    if (stock === undefined || stock < 0) {
      return c.json({ error: 'Stok tidak valid' }, 400)
    }

    const product = await db.product.update({
      where: { id },
      data: { stock: parseInt(stock) },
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

    return c.json({
      success: true,
      data: product,
    })
  } catch (error) {
    console.error('Update stock error:', error)
    return c.json({ error: 'Gagal mengubah stok' }, 500)
  }
})

export default products