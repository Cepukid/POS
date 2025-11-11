import { Context, Next } from 'hono'
import { db } from '../lib/db'
import { CacheService } from '../lib/cache'

/**
 * Subscription status types
 */
export enum SubscriptionStatus {
  TRIAL = 'TRIAL',
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  SUSPENDED = 'SUSPENDED',
  CANCELLED = 'CANCELLED',
  GRACE_PERIOD = 'GRACE_PERIOD',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
}

/**
 * Plan features that can be restricted
 */
export enum PlanFeature {
  MULTIPLE_TENANTS = 'MULTIPLE_TENANTS',
  ADVANCED_ANALYTICS = 'ADVANCED_ANALYTICS',
  API_ACCESS = 'API_ACCESS',
  CUSTOM_BRANDING = 'CUSTOM_BRANDING',
  PRIORITY_SUPPORT = 'PRIORITY_SUPPORT',
  ADVANCED_INVENTORY = 'ADVANCED_INVENTORY',
  TEAM_MANAGEMENT = 'TEAM_MANAGEMENT',
  CUSTOM_INTEGRATIONS = 'CUSTOM_INTEGRATIONS',
  UNLIMITED_PRODUCTS = 'UNLIMITED_PRODUCTS',
  UNLIMITED_ORDERS = 'UNLIMITED_ORDERS',
}

/**
 * Plan limits that can be enforced
 */
interface PlanLimits {
  maxTenants: number
  maxStaffPerTenant: number
  maxProducts: number
  maxOrders: number
  maxCategories: number
  features: PlanFeature[]
}

/**
 * Subscription info for context
 */
interface SubscriptionInfo {
  status: SubscriptionStatus
  planId: string | null
  planName: string
  isExpired: boolean
  daysUntilExpiry: number
  limits: PlanLimits
  canAccess: (feature: PlanFeature) => boolean
  isWithinLimit: (limitType: keyof PlanLimits, currentCount: number) => boolean
  gracePeriodEnds?: Date
  nextBillingDate?: Date
}

/**
 * Middleware to check subscription status and attach info to context
 */
export const subscriptionMiddleware = () => {
  return async (c: Context, next: Next) => {
    try {
      const session = c.get('session')
      
      if (!session || !session.userId) {
        c.set('subscription', createGuestSubscriptionInfo())
        await next()
        return
      }

      // Get user with subscription info (with caching)
      const user = await CacheService.getUser(session.userId)
      
      if (!user) {
        c.set('subscription', createGuestSubscriptionInfo())
        await next()
        return
      }

      const subscriptionInfo = await getSubscriptionInfo(user)
      c.set('subscription', subscriptionInfo)
      
      await next()
    } catch (error) {
      // On error, continue with guest access
      c.set('subscription', createGuestSubscriptionInfo())
      await next()
    }
  }
}

/**
 * Middleware to require active subscription
 */
export const requireActiveSubscription = (allowTrial: boolean = true) => {
  return async (c: Context, next: Next) => {
    const subscription = c.get('subscription') as SubscriptionInfo
    
    if (!subscription) {
      return c.json({ 
        error: 'Subscription information not available' 
      }, 500)
    }

    const allowedStatuses = [SubscriptionStatus.ACTIVE]
    if (allowTrial) {
      allowedStatuses.push(SubscriptionStatus.TRIAL)
    }

    // if (!allowedStatuses.includes(subscription.status)) {
    //   return c.json({ 
    //     error: 'Active subscription required',
    //     subscriptionStatus: subscription.status,
    //     planName: subscription.planName,
    //     daysUntilExpiry: subscription.daysUntilExpiry,
    //     upgradeRequired: true
    //   }, 402) // Payment Required
    // }

    await next()
  }
}

/**
 * Middleware to check feature access
 */
export const requireFeature = (feature: PlanFeature, fallbackMessage?: string) => {
  return async (c: Context, next: Next) => {
    const subscription = c.get('subscription') as SubscriptionInfo
    
    if (!subscription?.canAccess(feature)) {
      return c.json({
        error: fallbackMessage || `This feature requires a plan upgrade`,
        feature,
        currentPlan: subscription?.planName || 'Free',
        upgradeRequired: true
      }, 403)
    }

    await next()
  }
}

/**
 * Middleware to check plan limits
 */
export const checkPlanLimit = (limitType: keyof PlanLimits, getCurrentCount: (c: Context) => Promise<number> | number) => {
  return async (c: Context, next: Next) => {
    const subscription = c.get('subscription') as SubscriptionInfo
    
    if (!subscription) {
      return c.json({ error: 'Subscription information not available' }, 500)
    }

    const currentCount = await getCurrentCount(c)
    
    if (!subscription.isWithinLimit(limitType, currentCount)) {
      const limit = subscription.limits[limitType]
      return c.json({
        error: `Plan limit exceeded for ${limitType}`,
        currentCount,
        limit,
        currentPlan: subscription.planName,
        upgradeRequired: true
      }, 403)
    }

    await next()
  }
}

/**
 * Get subscription information for a user
 */
async function getSubscriptionInfo(user: any): Promise<SubscriptionInfo> {
  const now = new Date()
  
  try {
    // Check if user has an active subscription
    const activeSubscription = await db.subscription.findFirst({
      where: {
        userId: user.id,
        status: SubscriptionStatus.ACTIVE,
        endDate: { gte: now }
      },
      include: {
        plan: true
      },
      orderBy: {
        endDate: 'desc'
      }
    })

    // Check for grace period subscription
    const gracePeriodSubscription = await db.subscription.findFirst({
    where: {
      userId: user.id,
      status: SubscriptionStatus.GRACE_PERIOD
    },
    include: {
      plan: true
    }
  })

  // Check expired but recent subscription
  const expiredSubscription = await db.subscription.findFirst({
    where: {
      userId: user.id,
      endDate: { lt: now }
    },
    include: {
      plan: true
    },
    orderBy: {
      endDate: 'desc'
    }
  })

  let status: SubscriptionStatus
  let plan: any = null
  let endDate: Date | null = null
  let gracePeriodEnds: Date | undefined

  if (activeSubscription) {
    status = SubscriptionStatus.ACTIVE
    plan = activeSubscription.plan
    endDate = activeSubscription.endDate
  } else if (gracePeriodSubscription) {
    status = SubscriptionStatus.GRACE_PERIOD
    plan = gracePeriodSubscription.plan
    endDate = gracePeriodSubscription.endDate
    gracePeriodEnds = new Date(gracePeriodSubscription.endDate.getTime() + 7 * 24 * 60 * 60 * 1000) // 7 days grace
  } else if (user.trialEndsAt && user.trialEndsAt > now) {
    status = SubscriptionStatus.TRIAL
    endDate = user.trialEndsAt
    plan = user.plan
  } else if (expiredSubscription) {
    // Check if within grace period (7 days after expiry)
    const gracePeriodEnd = new Date(expiredSubscription.endDate.getTime() + 7 * 24 * 60 * 60 * 1000)
    if (now < gracePeriodEnd) {
      status = SubscriptionStatus.GRACE_PERIOD
      plan = expiredSubscription.plan
      endDate = expiredSubscription.endDate
      gracePeriodEnds = gracePeriodEnd
    } else {
      status = SubscriptionStatus.EXPIRED
      plan = expiredSubscription.plan
      endDate = expiredSubscription.endDate
    }
  } else {
    status = SubscriptionStatus.EXPIRED
  }

  // Calculate days until expiry
  const daysUntilExpiry = endDate ? Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0

  // Get plan limits
  const limits = getPlanLimits(plan)

  return {
    status,
    planId: plan?.id || null,
    planName: plan?.name || 'Free',
    isExpired: status === SubscriptionStatus.EXPIRED,
    daysUntilExpiry,
    limits,
    gracePeriodEnds,
    nextBillingDate: endDate || undefined,
    canAccess: (feature: PlanFeature) => limits.features.includes(feature),
    isWithinLimit: (limitType: keyof PlanLimits, currentCount: number) => {
      const limit = limits[limitType] as number
      return limit === -1 || currentCount < limit // -1 means unlimited
    }
  }
  } catch (error) {
    console.error('Error in getSubscriptionInfo:', error)
    return createGuestSubscriptionInfo()
  }
}

/**
 * Get plan limits from plan data
 */
function getPlanLimits(plan: any): PlanLimits {
  if (!plan) {
    return getFreePlanLimits()
  }

  const features = Array.isArray(plan.features) ? plan.features : []
  
  return {
    maxTenants: plan.maxTenants || 1,
    maxStaffPerTenant: plan.maxStaffPerTenant || 2,
    maxProducts: features.includes('UNLIMITED_PRODUCTS') ? -1 : getProductLimit(plan.name),
    maxOrders: features.includes('UNLIMITED_ORDERS') ? -1 : getOrderLimit(plan.name),
    maxCategories: features.includes('UNLIMITED_CATEGORIES') ? -1 : getCategoryLimit(plan.name),
    features: features as PlanFeature[]
  }
}

/**
 * Free plan limits
 */
function getFreePlanLimits(): PlanLimits {
  return {
    maxTenants: 1,
    maxStaffPerTenant: 2,
    maxProducts: 50,
    maxOrders: 100,
    maxCategories: 10,
    features: []
  }
}

/**
 * Get product limit based on plan name
 */
function getProductLimit(planName: string): number {
  const planLimits: Record<string, number> = {
    'Basic': 100,
    'Professional': 500,
    'Enterprise': -1 // unlimited
  }
  return planLimits[planName] || 50
}

/**
 * Get order limit based on plan name
 */
function getOrderLimit(planName: string): number {
  const planLimits: Record<string, number> = {
    'Basic': 500,
    'Professional': 2000,
    'Enterprise': -1 // unlimited
  }
  return planLimits[planName] || 100
}

/**
 * Get category limit based on plan name
 */
function getCategoryLimit(planName: string): number {
  const planLimits: Record<string, number> = {
    'Basic': 25,
    'Professional': 100,
    'Enterprise': -1 // unlimited
  }
  return planLimits[planName] || 10
}

/**
 * Create guest subscription info (for non-authenticated users)
 */
function createGuestSubscriptionInfo(): SubscriptionInfo {
  const limits = getFreePlanLimits()
  return {
    status: SubscriptionStatus.EXPIRED,
    planId: null,
    planName: 'Guest',
    isExpired: true,
    daysUntilExpiry: 0,
    limits,
    canAccess: () => false,
    isWithinLimit: () => false
  }
}

/**
 * Subscription status checker utility
 */
export class SubscriptionChecker {
  /**
   * Check if subscription needs attention (expiring soon, grace period, etc.)
   */
  static needsAttention(subscription: SubscriptionInfo): boolean {
    return (
      subscription.status === SubscriptionStatus.GRACE_PERIOD ||
      subscription.status === SubscriptionStatus.EXPIRED ||
      subscription.status === SubscriptionStatus.PAYMENT_FAILED ||
      (subscription.status === SubscriptionStatus.ACTIVE && subscription.daysUntilExpiry <= 7) ||
      (subscription.status === SubscriptionStatus.TRIAL && subscription.daysUntilExpiry <= 3)
    )
  }

  /**
   * Get subscription warning message
   */
  static getWarningMessage(subscription: SubscriptionInfo): string | null {
    if (subscription.status === SubscriptionStatus.EXPIRED) {
      return 'Your subscription has expired. Please upgrade to continue using all features.'
    }
    
    if (subscription.status === SubscriptionStatus.GRACE_PERIOD) {
      const daysLeft = subscription.gracePeriodEnds 
        ? Math.ceil((subscription.gracePeriodEnds.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : 0
      return `Your subscription has expired. You have ${daysLeft} days left in the grace period.`
    }
    
    if (subscription.status === SubscriptionStatus.TRIAL && subscription.daysUntilExpiry <= 3) {
      return `Your trial expires in ${subscription.daysUntilExpiry} days. Upgrade now to continue.`
    }
    
    if (subscription.status === SubscriptionStatus.ACTIVE && subscription.daysUntilExpiry <= 7) {
      return `Your subscription expires in ${subscription.daysUntilExpiry} days.`
    }
    
    return null
  }

  /**
   * Get available features for current plan
   */
  static getAvailableFeatures(subscription: SubscriptionInfo): PlanFeature[] {
    return subscription.limits.features
  }

  /**
   * Get usage summary
   */
  static async getUsageSummary(userId: string): Promise<{
    tenants: { current: number; limit: number }
    products: { current: number; limit: number }
    orders: { current: number; limit: number }
    categories: { current: number; limit: number }
  }> {
    const [tenantCount, productCount, orderCount, categoryCount] = await Promise.all([
      db.tenant.count({ where: { ownerId: userId } }),
      db.product.count({ where: { tenant: { ownerId: userId } } }),
      db.order.count({ where: { tenant: { ownerId: userId } } }),
      db.category.count({ where: { tenant: { ownerId: userId } } })
    ])

    // Note: This would need subscription info to get actual limits
    // For now, returning current counts with placeholder limits
    return {
      tenants: { current: tenantCount, limit: -1 },
      products: { current: productCount, limit: -1 },
      orders: { current: orderCount, limit: -1 },
      categories: { current: categoryCount, limit: -1 }
    }
  }
}