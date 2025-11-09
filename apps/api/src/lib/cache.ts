import { CacheManager, CACHE_TTL, CACHE_KEYS } from './redis'
import { db } from './db'

/**
 * Cache service for database queries and expensive operations
 */
export class CacheService {
  /**
   * Cache tenant data
   */
  static async getTenant(tenantId: string) {
    const cacheKey = CacheManager.key(CACHE_KEYS.TENANT, tenantId)
    
    // Try to get from cache first
    const cached = await CacheManager.get(cacheKey)
    if (cached) {
      return cached
    }
    
    // If not in cache, fetch from database
    const tenant = await db.tenant.findUnique({
      where: { id: tenantId },
      include: {
        plan: true,
        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
          }
        },
        categories: {
          select: {
            id: true,
            name: true,
            productCount: true,
          }
        },
        _count: {
          select: {
            users: true,
            categories: true,
            products: true,
            orders: true,
          }
        }
      }
    })
    
    if (tenant) {
      // Cache for 30 minutes
      await CacheManager.set(cacheKey, tenant, CACHE_TTL.LONG)
    }
    
    return tenant
  }

  /**
   * Cache tenant by slug
   */
  static async getTenantBySlug(slug: string) {
    const cacheKey = CacheManager.key(CACHE_KEYS.TENANT, 'slug', slug)
    
    const cached = await CacheManager.get(cacheKey)
    if (cached) {
      return cached
    }
    
    const tenant = await db.tenant.findUnique({
      where: { slug },
      include: {
        plan: true,
      }
    })
    
    if (tenant) {
      await CacheManager.set(cacheKey, tenant, CACHE_TTL.LONG)
    }
    
    return tenant
  }

  /**
   * Cache user data
   */
  static async getUser(userId: string) {
    const cacheKey = CacheManager.key(CACHE_KEYS.USER, userId)
    
    const cached = await CacheManager.get(cacheKey)
    if (cached) {
      return cached
    }
    
    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        tenant: {
          include: {
            plan: true,
          }
        }
      }
    })
    
    if (user) {
      await CacheManager.set(cacheKey, user, CACHE_TTL.MEDIUM)
    }
    
    return user
  }

  /**
   * Cache admin data
   */
  static async getAdmin(adminId: string) {
    const cacheKey = CacheManager.key(CACHE_KEYS.ADMIN, adminId)
    
    const cached = await CacheManager.get(cacheKey)
    if (cached) {
      return cached
    }
    
    const admin = await db.admin.findUnique({
      where: { id: adminId }
    })
    
    if (admin) {
      await CacheManager.set(cacheKey, admin, CACHE_TTL.MEDIUM)
    }
    
    return admin
  }

  /**
   * Cache categories for a tenant
   */
  static async getTenantCategories(tenantId: string) {
    const cacheKey = CacheManager.key(CACHE_KEYS.CATEGORY, 'tenant', tenantId)
    
    const cached = await CacheManager.get(cacheKey)
    if (cached) {
      return cached
    }
    
    const categories = await db.category.findMany({
      where: { tenantId },
      include: {
        parent: true,
        children: {
          include: {
            children: true,
          }
        },
        _count: {
          select: {
            products: true,
          }
        }
      },
      orderBy: [
        { sortOrder: 'asc' },
        { name: 'asc' }
      ]
    })

    // Build hierarchy and add product counts
    const categoriesWithCounts = categories.map(category => ({
      ...category,
      productCount: category._count.products,
    }))

    const result = {
      categories: this.buildCategoryHierarchy(categoriesWithCounts),
      totalCount: categories.length,
      rootCount: categories.filter(c => !c.parentId).length,
    }
    
    await CacheManager.set(cacheKey, result, CACHE_TTL.MEDIUM)
    return result
  }

  /**
   * Cache products for a tenant
   */
  static async getTenantProducts(tenantId: string, options?: {
    categoryId?: string
    limit?: number
    offset?: number
  }) {
    const cacheKey = CacheManager.key(
      CACHE_KEYS.PRODUCT, 
      'tenant', 
      tenantId,
      options?.categoryId || 'all',
      `${options?.limit || 50}:${options?.offset || 0}`
    )
    
    const cached = await CacheManager.get(cacheKey)
    if (cached) {
      return cached
    }
    
    const where: any = { tenantId }
    if (options?.categoryId) {
      where.categoryId = options.categoryId
    }
    
    const [products, totalCount] = await Promise.all([
      db.product.findMany({
        where,
        include: {
          category: true,
          stock: true,
          variants: true,
        },
        orderBy: { name: 'asc' },
        take: options?.limit || 50,
        skip: options?.offset || 0,
      }),
      db.product.count({ where })
    ])
    
    const result = {
      products,
      totalCount,
      hasMore: (options?.offset || 0) + products.length < totalCount,
    }
    
    // Cache for shorter time for products (they change more frequently)
    await CacheManager.set(cacheKey, result, CACHE_TTL.SHORT)
    return result
  }

  /**
   * Cache analytics dashboard data
   */
  static async getDashboardAnalytics(tenantId?: string, adminView: boolean = false) {
    const cacheKey = adminView 
      ? CacheManager.key(CACHE_KEYS.ANALYTICS, 'admin', 'dashboard')
      : CacheManager.key(CACHE_KEYS.ANALYTICS, 'tenant', tenantId || 'all', 'dashboard')
    
    const cached = await CacheManager.get(cacheKey)
    if (cached) {
      return cached
    }
    
    // This would contain your actual analytics queries
    // For now, we'll use a placeholder
    const analytics = await this.calculateAnalytics(tenantId, adminView)
    
    // Cache dashboard data for 2 minutes
    await CacheManager.set(cacheKey, analytics, CACHE_TTL.DASHBOARD)
    return analytics
  }

  /**
   * Invalidate cache for specific resources
   */
  static async invalidateTenant(tenantId: string) {
    await CacheManager.delPattern(`${CACHE_KEYS.TENANT}:${tenantId}*`)
    await CacheManager.delPattern(`${CACHE_KEYS.CATEGORY}:tenant:${tenantId}*`)
    await CacheManager.delPattern(`${CACHE_KEYS.PRODUCT}:tenant:${tenantId}*`)
    await CacheManager.delPattern(`${CACHE_KEYS.ANALYTICS}:tenant:${tenantId}*`)
  }

  static async invalidateUser(userId: string) {
    await CacheManager.delPattern(`${CACHE_KEYS.USER}:${userId}*`)
  }

  static async invalidateAdmin(adminId: string) {
    await CacheManager.delPattern(`${CACHE_KEYS.ADMIN}:${adminId}*`)
  }

  static async invalidateCategory(tenantId: string, categoryId?: string) {
    await CacheManager.delPattern(`${CACHE_KEYS.CATEGORY}:tenant:${tenantId}*`)
    if (categoryId) {
      await CacheManager.delPattern(`${CACHE_KEYS.PRODUCT}:*:${categoryId}*`)
    }
  }

  static async invalidateProduct(tenantId: string, categoryId?: string) {
    await CacheManager.delPattern(`${CACHE_KEYS.PRODUCT}:tenant:${tenantId}*`)
    if (categoryId) {
      await this.invalidateCategory(tenantId, categoryId)
    }
  }

  static async invalidateAnalytics(tenantId?: string) {
    if (tenantId) {
      await CacheManager.delPattern(`${CACHE_KEYS.ANALYTICS}:tenant:${tenantId}*`)
    } else {
      await CacheManager.delPattern(`${CACHE_KEYS.ANALYTICS}:*`)
    }
  }

  /**
   * Build category hierarchy
   */
  private static buildCategoryHierarchy(categories: any[]): any[] {
    const categoryMap = new Map()
    const rootCategories: any[] = []
    
    // Create a map of all categories
    categories.forEach(category => {
      categoryMap.set(category.id, { ...category, children: [] })
    })
    
    // Build the hierarchy
    categories.forEach(category => {
      const categoryNode = categoryMap.get(category.id)
      
      if (category.parentId) {
        const parent = categoryMap.get(category.parentId)
        if (parent) {
          parent.children.push(categoryNode)
        }
      } else {
        rootCategories.push(categoryNode)
      }
    })
    
    return rootCategories
  }

  /**
   * Calculate analytics (placeholder)
   */
  private static async calculateAnalytics(tenantId?: string, adminView: boolean = false) {
    // This would contain your actual analytics calculation logic
    // For now, return a placeholder structure
    if (adminView) {
      // Admin analytics
      const [userCount, tenantCount, orderCount, revenue] = await Promise.all([
        db.user.count(),
        db.tenant.count(),
        db.order.count(),
        db.subscription.aggregate({
          _sum: { amount: true },
          where: { status: 'ACTIVE' }
        })
      ])

      return {
        users: userCount,
        tenants: tenantCount,
        orders: orderCount,
        revenue: revenue._sum.amount || 0,
        calculatedAt: new Date(),
      }
    } else {
      // Tenant analytics
      const where = tenantId ? { tenantId } : {}
      
      const [productCount, categoryCount, orderCount, revenue] = await Promise.all([
        db.product.count({ where }),
        db.category.count({ where }),
        db.order.count({ where }),
        db.order.aggregate({
          _sum: { total: true },
          where: { ...where, status: { not: 'CANCELLED' } }
        })
      ])

      return {
        products: productCount,
        categories: categoryCount,
        orders: orderCount,
        revenue: revenue._sum.total || 0,
        calculatedAt: new Date(),
      }
    }
  }
}

/**
 * Cache warming functions
 */
export class CacheWarmer {
  /**
   * Warm up tenant cache
   */
  static async warmTenantCache(tenantId: string) {
    await Promise.all([
      CacheService.getTenant(tenantId),
      CacheService.getTenantCategories(tenantId),
      CacheService.getTenantProducts(tenantId, { limit: 100 }),
    ])
  }

  /**
   * Warm up admin dashboard cache
   */
  static async warmAdminDashboard() {
    await CacheService.getDashboardAnalytics(undefined, true)
  }

  /**
   * Warm up popular data
   */
  static async warmPopularData() {
    // Get most active tenants and warm their cache
    const activeTenants = await db.tenant.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 10,
      select: { id: true }
    })

    await Promise.all(
      activeTenants.map(tenant => 
        this.warmTenantCache(tenant.id)
      )
    )
  }
}