import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { prisma } from '../lib/database'

const products = new Hono()

// Get products by tenant
products.get('/:tenantId', requireAuth, async (c) => {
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
      prisma.product.findMany({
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
      prisma.product.count({ where }),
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

    const product = await prisma.product.findUnique({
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

// Create new product
products.post('/', requireAuth, async (c) => {
  try {
    const body = await c.req.json()
    const { name, description, sku, price, cost, stock, minStock, categoryId, tenantId, image } = body

    // Check if SKU already exists for this tenant
    if (sku) {
      const existingSku = await prisma.product.findFirst({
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
    const existingName = await prisma.product.findFirst({
      where: {
        name,
        tenantId,
      },
    })

    if (existingName) {
      return c.json({ error: 'Nama produk sudah digunakan' }, 400)
    }

    const product = await prisma.product.create({
      data: {
        name,
        description: description || null,
        sku: sku || null,
        price: parseFloat(price) || 0,
        cost: cost ? parseFloat(cost) : null,
        stock: parseInt(stock) || 0,
        minStock: parseInt(minStock) || 0,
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

// Update product
products.put('/:id', requireAuth, async (c) => {
  try {
    const id = c.req.param('id')
    const body = await c.req.json()
    const { name, description, sku, price, cost, stock, minStock, categoryId, image } = body

    // Check if product exists
    const existingProduct = await prisma.product.findUnique({
      where: { id },
    })

    if (!existingProduct) {
      return c.json({ error: 'Produk tidak ditemukan' }, 404)
    }

    // Check if SKU already exists for this tenant (excluding current product)
    if (sku) {
      const existingSku = await prisma.product.findFirst({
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
      const existingName = await prisma.product.findFirst({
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

    const product = await prisma.product.update({
      where: { id },
      data: {
        name: name || existingProduct.name,
        description: description !== undefined ? description || null : existingProduct.description,
        sku: sku !== undefined ? sku || null : existingProduct.sku,
        price: price !== undefined ? parseFloat(price) : existingProduct.price,
        cost: cost !== undefined ? (cost ? parseFloat(cost) : null) : existingProduct.cost,
        stock: stock !== undefined ? parseInt(stock) : existingProduct.stock,
        minStock: minStock !== undefined ? parseInt(minStock) : existingProduct.minStock,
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
    const product = await prisma.product.findUnique({
      where: { id },
    })

    if (!product) {
      return c.json({ error: 'Produk tidak ditemukan' }, 404)
    }

    // Check if product is used in any orders
    const orderItems = await prisma.orderItem.findFirst({
      where: { productId: id },
    })

    if (orderItems) {
      // Soft delete - just mark as inactive
      await prisma.product.update({
        where: { id },
        data: { isActive: false },
      })
    } else {
      // Hard delete if not used in orders
      await prisma.product.delete({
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

    const product = await prisma.product.update({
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