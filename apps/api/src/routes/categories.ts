import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../lib/db'
import { requireAuth, requireOwner } from '../middleware/auth'

const categories = new Hono()

// All category routes require authentication
categories.use('*', requireAuth, requireOwner)

// Create category schema
const createCategorySchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color harus format hex (#FFFFFF)').optional(),
  parentId: z.string().optional(),
  tenantId: z.string(),
})

// Update category schema
const updateCategorySchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter').optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color harus format hex (#FFFFFF)').optional(),
  parentId: z.string().optional(),
  sortOrder: z.number().optional(),
})

// Get all categories for specific tenant with hierarchy
categories.get('/:tenantId', async (c) => {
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
    })

    if (!tenant) {
      return c.json({ error: 'Tenant not found' }, 404)
    }

    // Get all categories for this tenant
    const allCategories = await db.category.findMany({
      where: {
        tenantId: tenantId,
        isActive: true,
      },
      include: {
        parent: true,
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            products: { where: { isActive: true } },
          },
        },
      },
      orderBy: { sortOrder: 'asc' },
    })

    // Build hierarchical structure
    const rootCategories = allCategories.filter(cat => !cat.parentId)
    const childCategories = allCategories.filter(cat => cat.parentId)

    const buildHierarchy = (parentCategory: any) => {
      const children = childCategories.filter(cat => cat.parentId === parentCategory.id)
      return {
        ...parentCategory,
        children: children.map(buildHierarchy),
        productCount: parentCategory._count.products,
      }
    }

    const hierarchicalCategories = rootCategories.map(buildHierarchy)

    return c.json({
      success: true,
      data: {
        categories: hierarchicalCategories,
        totalCount: allCategories.length,
        rootCount: rootCategories.length,
      },
    })
  } catch (error) {
    console.error('Get categories error:', error)
    return c.json({ error: 'Failed to fetch categories' }, 500)
  }
})

// Create new category
categories.post('/', zValidator('json', createCategorySchema), async (c) => {
  const user = c.get('user')
  const { name, description, icon, color, parentId, tenantId } = c.req.valid('json')

  try {
    // Check if tenant belongs to user
    const tenant = await db.tenant.findFirst({
      where: {
        id: tenantId,
        ownerId: user.id,
        isActive: true,
      },
    })

    if (!tenant) {
      return c.json({ error: 'Tenant not found' }, 404)
    }

    // Check if parent category exists (if parentId provided)
    if (parentId) {
      const parentCategory = await db.category.findFirst({
        where: {
          id: parentId,
          tenantId: tenantId,
          isActive: true,
        },
      })

      if (!parentCategory) {
        return c.json({ error: 'Parent category not found' }, 400)
      }
    }

    // Check if category name already exists in same parent
    const existingCategory = await db.category.findFirst({
      where: {
        name: name,
        tenantId: tenantId,
        parentId: parentId || null,
        isActive: true,
      },
    })

    if (existingCategory) {
      return c.json({ error: 'Nama kategori sudah ada dalam parent yang sama' }, 400)
    }

    // Get next sort order
    const lastCategory = await db.category.findFirst({
      where: {
        tenantId: tenantId,
        parentId: parentId || null,
        isActive: true,
      },
      orderBy: { sortOrder: 'desc' },
    })

    const sortOrder = (lastCategory?.sortOrder || 0) + 1

    // Create category
    const newCategory = await db.category.create({
      data: {
        name,
        description,
        icon,
        color,
        parentId,
        tenantId,
        sortOrder,
      },
      include: {
        parent: true,
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            products: { where: { isActive: true } },
          },
        },
      },
    })

    return c.json({
      success: true,
      data: {
        ...newCategory,
        productCount: newCategory._count.products,
      },
    })
  } catch (error) {
    console.error('Create category error:', error)
    return c.json({ error: 'Failed to create category' }, 500)
  }
})

// Update category
categories.put('/:id', zValidator('json', updateCategorySchema), async (c) => {
  const user = c.get('user')
  const categoryId = c.req.param('id')
  const updateData = c.req.valid('json')

  try {
    // Check if category exists and belongs to user's tenant
    const existingCategory = await db.category.findFirst({
      where: {
        id: categoryId,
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

    if (!existingCategory) {
      return c.json({ error: 'Category not found' }, 404)
    }

    // Check if new parent category exists (if parentId provided)
    if (updateData.parentId && updateData.parentId !== existingCategory.parentId) {
      // Prevent circular reference
      if (updateData.parentId === categoryId) {
        return c.json({ error: 'Category cannot be its own parent' }, 400)
      }

      const parentCategory = await db.category.findFirst({
        where: {
          id: updateData.parentId,
          tenantId: existingCategory.tenantId,
          isActive: true,
        },
      })

      if (!parentCategory) {
        return c.json({ error: 'Parent category not found' }, 400)
      }
    }

    // Check if new name conflicts (if name is being changed)
    if (updateData.name && updateData.name !== existingCategory.name) {
      const nameExists = await db.category.findFirst({
        where: {
          name: updateData.name,
          tenantId: existingCategory.tenantId,
          parentId: updateData.parentId ?? existingCategory.parentId,
          isActive: true,
          id: { not: categoryId },
        },
      })

      if (nameExists) {
        return c.json({ error: 'Nama kategori sudah ada dalam parent yang sama' }, 400)
      }
    }

    // Update category
    const updatedCategory = await db.category.update({
      where: { id: categoryId },
      data: updateData,
      include: {
        parent: true,
        children: {
          where: { isActive: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: {
            products: { where: { isActive: true } },
          },
        },
      },
    })

    return c.json({
      success: true,
      data: {
        ...updatedCategory,
        productCount: updatedCategory._count.products,
      },
    })
  } catch (error) {
    console.error('Update category error:', error)
    return c.json({ error: 'Failed to update category' }, 500)
  }
})

// Soft delete category
categories.delete('/:id', async (c) => {
  const user = c.get('user')
  const categoryId = c.req.param('id')

  try {
    // Check if category exists and belongs to user's tenant
    const existingCategory = await db.category.findFirst({
      where: {
        id: categoryId,
        isActive: true,
        tenant: {
          ownerId: user.id,
          isActive: true,
        },
      },
      include: {
        children: {
          where: { isActive: true },
        },
        _count: {
          select: {
            products: { where: { isActive: true } },
          },
        },
      },
    })

    if (!existingCategory) {
      return c.json({ error: 'Category not found' }, 404)
    }

    // Check if category has products
    if (existingCategory._count.products > 0) {
      return c.json({
        error: 'Cannot delete category with products',
        message: `Category has ${existingCategory._count.products} products. Move or delete products first.`,
      }, 400)
    }

    // Check if category has children
    if (existingCategory.children.length > 0) {
      return c.json({
        error: 'Cannot delete category with subcategories',
        message: `Category has ${existingCategory.children.length} subcategories. Move or delete subcategories first.`,
      }, 400)
    }

    // Soft delete category (set isActive to false)
    await db.category.update({
      where: { id: categoryId },
      data: { isActive: false },
    })

    return c.json({
      success: true,
      message: 'Category deleted successfully',
    })
  } catch (error) {
    console.error('Delete category error:', error)
    return c.json({ error: 'Failed to delete category' }, 500)
  }
})

export default categories