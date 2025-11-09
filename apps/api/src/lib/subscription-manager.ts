import { db } from './db'
import { NotificationService } from './notifications'
import { CacheService } from './cache'
import { SubscriptionStatus } from '../middleware/subscription'

/**
 * Grace period duration in days
 */
const GRACE_PERIOD_DAYS = 7

/**
 * Data retention period after account suspension (in days)
 */
const DATA_RETENTION_DAYS = 30

/**
 * Trial period duration in days
 */
const TRIAL_PERIOD_DAYS = 14

/**
 * Account action types
 */
export enum AccountAction {
  SUSPEND = 'SUSPEND',
  REACTIVATE = 'REACTIVATE',
  DELETE_DATA = 'DELETE_DATA',
  EXTEND_GRACE = 'EXTEND_GRACE',
  START_TRIAL = 'START_TRIAL',
  UPGRADE_PLAN = 'UPGRADE_PLAN',
  DOWNGRADE_PLAN = 'DOWNGRADE_PLAN',
}

/**
 * Suspension reason types
 */
export enum SuspensionReason {
  EXPIRED_SUBSCRIPTION = 'EXPIRED_SUBSCRIPTION',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  GRACE_PERIOD_ENDED = 'GRACE_PERIOD_ENDED',
  ADMIN_ACTION = 'ADMIN_ACTION',
  POLICY_VIOLATION = 'POLICY_VIOLATION',
}

/**
 * Comprehensive subscription and account management service
 */
export class SubscriptionManager {
  /**
   * Handle subscription expiry
   */
  static async handleSubscriptionExpiry(userId: string): Promise<void> {
    console.log(`🔄 Handling subscription expiry for user: ${userId}`)

    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          orderBy: { endDate: 'desc' },
          take: 1
        },
        tenants: true
      }
    })

    if (!user) {
      console.error(`❌ User not found: ${userId}`)
      return
    }

    const latestSubscription = user.subscriptions[0]
    const now = new Date()

    if (latestSubscription && latestSubscription.endDate < now) {
      // Start grace period
      await this.startGracePeriod(userId, latestSubscription.id)
      
      // Notify user
      for (const tenant of user.tenants) {
        await NotificationService.sendSubscriptionExpiryNotification(
          userId,
          tenant.id,
          0, // expired
          latestSubscription.plan?.name || 'Unknown'
        )
      }

      // Log action
      await this.logAccountAction(userId, AccountAction.SUSPEND, {
        reason: SuspensionReason.EXPIRED_SUBSCRIPTION,
        subscriptionId: latestSubscription.id,
        gracePeriodEnds: new Date(now.getTime() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000)
      })
    }
  }

  /**
   * Start grace period for expired subscription
   */
  static async startGracePeriod(userId: string, subscriptionId: string): Promise<void> {
    console.log(`⏰ Starting grace period for user: ${userId}`)

    const gracePeriodEnd = new Date(Date.now() + GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000)

    // Update subscription status to grace period
    await db.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: SubscriptionStatus.GRACE_PERIOD,
        // Store grace period end in metadata or separate field
        updatedAt: new Date()
      }
    })

    // Update user status
    await db.user.update({
      where: { id: userId },
      data: {
        subscriptionStatus: SubscriptionStatus.GRACE_PERIOD,
        subscriptionEndsAt: gracePeriodEnd,
        updatedAt: new Date()
      }
    })

    // Schedule grace period end check
    await this.scheduleGracePeriodEndCheck(userId, gracePeriodEnd)

    // Send grace period notification
    const user = await db.user.findUnique({
      where: { id: userId },
      include: { tenants: true }
    })

    if (user) {
      for (const tenant of user.tenants) {
        await NotificationService.sendGracePeriodNotification(
          userId,
          tenant.id,
          GRACE_PERIOD_DAYS
        )
      }
    }

    // Invalidate caches
    await CacheService.invalidateUser(userId)
  }

  /**
   * Handle grace period expiry
   */
  static async handleGracePeriodExpiry(userId: string): Promise<void> {
    console.log(`⚠️ Handling grace period expiry for user: ${userId}`)

    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          where: { status: SubscriptionStatus.GRACE_PERIOD },
          orderBy: { endDate: 'desc' },
          take: 1
        },
        tenants: { include: { users: true } }
      }
    })

    if (!user) return

    // Suspend account and all associated tenants
    await this.suspendAccount(userId, SuspensionReason.GRACE_PERIOD_ENDED)

    // Notify all tenant users about suspension
    for (const tenant of user.tenants) {
      await this.notifyTenantSuspension(tenant.id, tenant.users)
    }

    // Schedule data deletion
    await this.scheduleDataDeletion(userId, DATA_RETENTION_DAYS)
  }

  /**
   * Suspend user account
   */
  static async suspendAccount(userId: string, reason: SuspensionReason, metadata?: any): Promise<void> {
    console.log(`🚫 Suspending account: ${userId}, reason: ${reason}`)

    // Update user status
    await db.user.update({
      where: { id: userId },
      data: {
        subscriptionStatus: SubscriptionStatus.SUSPENDED,
        isActive: false,
        updatedAt: new Date()
      }
    })

    // Update all user's subscriptions
    await db.subscription.updateMany({
      where: { 
        userId,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] }
      },
      data: {
        status: SubscriptionStatus.SUSPENDED,
        updatedAt: new Date()
      }
    })

    // Suspend all user's tenants
    await db.tenant.updateMany({
      where: { ownerId: userId },
      data: {
        isActive: false,
        updatedAt: new Date()
      }
    })

    // Log suspension
    await this.logAccountAction(userId, AccountAction.SUSPEND, {
      reason,
      suspendedAt: new Date(),
      dataRetentionUntil: new Date(Date.now() + DATA_RETENTION_DAYS * 24 * 60 * 60 * 1000),
      ...metadata
    })

    // Invalidate caches
    await CacheService.invalidateUser(userId)
    
    // Clear user sessions (force logout)
    // This would need to be implemented based on your session management
  }

  /**
   * Reactivate suspended account
   */
  static async reactivateAccount(userId: string, newPlanId?: string): Promise<void> {
    console.log(`✅ Reactivating account: ${userId}`)

    const user = await db.user.findUnique({
      where: { id: userId },
      include: { tenants: true }
    })

    if (!user) return

    // Update user status
    await db.user.update({
      where: { id: userId },
      data: {
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        isActive: true,
        planId: newPlanId || user.planId,
        updatedAt: new Date()
      }
    })

    // Create new subscription if plan provided
    if (newPlanId) {
      const plan = await db.plan.findUnique({ where: { id: newPlanId } })
      
      if (plan) {
        const now = new Date()
        const endDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) // 30 days

        await db.subscription.create({
          data: {
            userId,
            planId: newPlanId,
            status: SubscriptionStatus.ACTIVE,
            startDate: now,
            endDate,
            amount: plan.price,
            currency: plan.currency,
            paymentMethod: 'manual_reactivation'
          }
        })
      }
    }

    // Reactivate all user's tenants
    await db.tenant.updateMany({
      where: { ownerId: userId },
      data: {
        isActive: true,
        updatedAt: new Date()
      }
    })

    // Send reactivation notifications
    for (const tenant of user.tenants) {
      await NotificationService.sendPaymentSuccessfulNotification(
        userId,
        tenant.id,
        0, // amount placeholder
        'IDR',
        'Reactivated',
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      )
    }

    // Log reactivation
    await this.logAccountAction(userId, AccountAction.REACTIVATE, {
      reactivatedAt: new Date(),
      newPlanId
    })

    // Invalidate caches
    await CacheService.invalidateUser(userId)
  }

  /**
   * Start free trial
   */
  static async startFreeTrial(userId: string): Promise<void> {
    console.log(`🆓 Starting free trial for user: ${userId}`)

    const trialEnd = new Date(Date.now() + TRIAL_PERIOD_DAYS * 24 * 60 * 60 * 1000)

    await db.user.update({
      where: { id: userId },
      data: {
        subscriptionStatus: SubscriptionStatus.TRIAL,
        trialEndsAt: trialEnd,
        isActive: true,
        updatedAt: new Date()
      }
    })

    // Log trial start
    await this.logAccountAction(userId, AccountAction.START_TRIAL, {
      trialStarted: new Date(),
      trialEnds: trialEnd
    })

    // Schedule trial expiry reminders
    await this.scheduleTrialReminders(userId, trialEnd)

    // Invalidate caches
    await CacheService.invalidateUser(userId)
  }

  /**
   * Upgrade user plan
   */
  static async upgradePlan(userId: string, newPlanId: string, paymentMethod?: string): Promise<void> {
    console.log(`⬆️ Upgrading plan for user: ${userId} to plan: ${newPlanId}`)

    const [user, newPlan] = await Promise.all([
      db.user.findUnique({
        where: { id: userId },
        include: { 
          plan: true,
          subscriptions: {
            where: { status: SubscriptionStatus.ACTIVE },
            orderBy: { endDate: 'desc' },
            take: 1
          }
        }
      }),
      db.plan.findUnique({ where: { id: newPlanId } })
    ])

    if (!user || !newPlan) return

    // End current subscription
    if (user.subscriptions.length > 0) {
      await db.subscription.update({
        where: { id: user.subscriptions[0].id },
        data: {
          status: SubscriptionStatus.CANCELLED,
          updatedAt: new Date()
        }
      })
    }

    // Create new subscription
    const now = new Date()
    const endDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) // 30 days

    await db.subscription.create({
      data: {
        userId,
        planId: newPlanId,
        status: SubscriptionStatus.ACTIVE,
        startDate: now,
        endDate,
        amount: newPlan.price,
        currency: newPlan.currency,
        paymentMethod: paymentMethod || 'upgrade'
      }
    })

    // Update user
    await db.user.update({
      where: { id: userId },
      data: {
        planId: newPlanId,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        subscriptionEndsAt: endDate,
        isActive: true,
        updatedAt: new Date()
      }
    })

    // Log upgrade
    await this.logAccountAction(userId, AccountAction.UPGRADE_PLAN, {
      previousPlan: user.plan?.name || 'Free',
      newPlan: newPlan.name,
      upgradedAt: new Date(),
      amount: newPlan.price,
      paymentMethod
    })

    // Send confirmation notification
    const userTenants = await db.tenant.findMany({ where: { ownerId: userId } })
    for (const tenant of userTenants) {
      await NotificationService.sendPaymentSuccessfulNotification(
        userId,
        tenant.id,
        Number(newPlan.price),
        newPlan.currency,
        newPlan.name,
        endDate
      )
    }

    // Invalidate caches
    await CacheService.invalidateUser(userId)
  }

  /**
   * Handle payment failure
   */
  static async handlePaymentFailure(userId: string, subscriptionId: string, amount: number): Promise<void> {
    console.log(`💳 Handling payment failure for user: ${userId}`)

    // Update subscription status
    await db.subscription.update({
      where: { id: subscriptionId },
      data: {
        status: SubscriptionStatus.PAYMENT_FAILED,
        updatedAt: new Date()
      }
    })

    // Get user and plan info
    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        plan: true,
        tenants: true,
        subscriptions: {
          where: { id: subscriptionId },
          include: { plan: true }
        }
      }
    })

    if (!user || !user.subscriptions[0]) return

    const subscription = user.subscriptions[0]

    // Send payment failed notification
    for (const tenant of user.tenants) {
      await NotificationService.sendPaymentFailedNotification(
        userId,
        tenant.id,
        amount,
        subscription.currency,
        subscription.plan.name
      )
    }

    // Start grace period if subscription was active
    if (subscription.endDate < new Date()) {
      await this.startGracePeriod(userId, subscriptionId)
    }

    // Log payment failure
    await this.logAccountAction(userId, AccountAction.SUSPEND, {
      reason: SuspensionReason.PAYMENT_FAILED,
      failedAmount: amount,
      currency: subscription.currency,
      subscriptionId
    })
  }

  /**
   * Schedule grace period end check
   */
  private static async scheduleGracePeriodEndCheck(userId: string, endDate: Date): Promise<void> {
    // This would typically be handled by a background job scheduler
    // For now, we'll just log it
    console.log(`📅 Scheduled grace period end check for user ${userId} at ${endDate.toISOString()}`)
  }

  /**
   * Schedule trial reminders
   */
  private static async scheduleTrialReminders(userId: string, trialEnd: Date): Promise<void> {
    // Schedule reminders at 7 days, 3 days, and 1 day before trial ends
    const reminderDates = [
      new Date(trialEnd.getTime() - 7 * 24 * 60 * 60 * 1000), // 7 days before
      new Date(trialEnd.getTime() - 3 * 24 * 60 * 60 * 1000), // 3 days before
      new Date(trialEnd.getTime() - 1 * 24 * 60 * 60 * 1000), // 1 day before
    ]

    for (const date of reminderDates) {
      console.log(`📅 Scheduled trial reminder for user ${userId} at ${date.toISOString()}`)
    }
  }

  /**
   * Schedule data deletion
   */
  private static async scheduleDataDeletion(userId: string, daysFromNow: number): Promise<void> {
    const deletionDate = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000)
    console.log(`🗑️ Scheduled data deletion for user ${userId} at ${deletionDate.toISOString()}`)
  }

  /**
   * Notify tenant users about suspension
   */
  private static async notifyTenantSuspension(tenantId: string, users: any[]): Promise<void> {
    for (const user of users) {
      if (user.isActive) {
        // Send suspension notification to tenant users
        // This would be a different type of notification
        console.log(`📢 Notifying tenant user ${user.id} about suspension`)
      }
    }
  }

  /**
   * Log account action for audit trail
   */
  private static async logAccountAction(
    userId: string, 
    action: AccountAction, 
    metadata: any
  ): Promise<void> {
    // In a real implementation, this would log to an audit table
    console.log(`📝 Account action logged:`, {
      userId,
      action,
      timestamp: new Date().toISOString(),
      metadata
    })

    // You might want to store this in a separate audit table:
    /*
    await db.accountAuditLog.create({
      data: {
        userId,
        action,
        metadata,
        timestamp: new Date()
      }
    })
    */
  }

  /**
   * Get account status summary
   */
  static async getAccountStatus(userId: string): Promise<{
    status: SubscriptionStatus
    planName: string
    daysUntilExpiry: number
    gracePeriodDaysLeft?: number
    actions: string[]
    warnings: string[]
  }> {
    const user = await db.user.findUnique({
      where: { id: userId },
      include: {
        plan: true,
        subscriptions: {
          orderBy: { endDate: 'desc' },
          take: 1
        }
      }
    })

    if (!user) {
      return {
        status: SubscriptionStatus.EXPIRED,
        planName: 'Unknown',
        daysUntilExpiry: 0,
        actions: [],
        warnings: ['User not found']
      }
    }

    const now = new Date()
    const subscription = user.subscriptions[0]
    const endDate = subscription?.endDate || user.trialEndsAt || user.subscriptionEndsAt
    
    const daysUntilExpiry = endDate 
      ? Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : 0

    const status = user.subscriptionStatus as SubscriptionStatus
    const planName = user.plan?.name || subscription?.plan?.name || 'Free'

    const actions: string[] = []
    const warnings: string[] = []

    // Determine available actions and warnings based on status
    switch (status) {
      case SubscriptionStatus.TRIAL:
        if (daysUntilExpiry <= 3) {
          warnings.push(`Trial expires in ${daysUntilExpiry} days`)
          actions.push('UPGRADE_PLAN')
        }
        break
      
      case SubscriptionStatus.ACTIVE:
        if (daysUntilExpiry <= 7) {
          warnings.push(`Subscription expires in ${daysUntilExpiry} days`)
          actions.push('RENEW_SUBSCRIPTION')
        }
        actions.push('UPGRADE_PLAN', 'DOWNGRADE_PLAN')
        break
      
      case SubscriptionStatus.GRACE_PERIOD:
        const graceDaysLeft = Math.max(0, GRACE_PERIOD_DAYS + daysUntilExpiry)
        warnings.push(`Grace period: ${graceDaysLeft} days left before suspension`)
        actions.push('REACTIVATE', 'UPGRADE_PLAN')
        return {
          status,
          planName,
          daysUntilExpiry,
          actions,
          warnings,
          gracePeriodDaysLeft: graceDaysLeft
        }
      
      case SubscriptionStatus.SUSPENDED:
        warnings.push('Account is suspended')
        actions.push('REACTIVATE')
        break
      
      case SubscriptionStatus.EXPIRED:
        warnings.push('Subscription has expired')
        actions.push('REACTIVATE', 'START_TRIAL')
        break
    }

    return {
      status,
      planName,
      daysUntilExpiry,
      actions,
      warnings
    }
  }
}

/**
 * Background job functions for subscription management
 */
export class SubscriptionBackgroundJobs {
  /**
   * Run daily subscription checks
   */
  static async runDailyChecks(): Promise<void> {
    console.log('🔄 Running daily subscription checks...')

    await Promise.all([
      this.checkExpiringSubscriptions(),
      this.checkExpiringTrials(),
      this.checkGracePeriods(),
      this.checkSuspendedAccounts(),
      this.cleanupExpiredData()
    ])
  }

  /**
   * Check for expiring subscriptions
   */
  private static async checkExpiringSubscriptions(): Promise<void> {
    const now = new Date()
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    const oneDayFromNow = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000)

    // Find subscriptions expiring in 7 days, 3 days, or 1 day
    const expiringSoon = await db.subscription.findMany({
      where: {
        status: SubscriptionStatus.ACTIVE,
        endDate: {
          lte: sevenDaysFromNow,
          gte: now
        }
      },
      include: {
        user: { include: { tenants: true } },
        plan: true
      }
    })

    for (const subscription of expiringSoon) {
      const daysUntil = Math.ceil(
        (subscription.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      )

      if ([7, 3, 1].includes(daysUntil)) {
        for (const tenant of subscription.user.tenants) {
          await NotificationService.sendSubscriptionExpiryNotification(
            subscription.userId,
            tenant.id,
            daysUntil,
            subscription.plan.name
          )
        }
      }
    }

    // Handle actually expired subscriptions
    const expired = await db.subscription.findMany({
      where: {
        status: SubscriptionStatus.ACTIVE,
        endDate: { lt: now }
      }
    })

    for (const subscription of expired) {
      await SubscriptionManager.handleSubscriptionExpiry(subscription.userId)
    }
  }

  /**
   * Check for expiring trials
   */
  private static async checkExpiringTrials(): Promise<void> {
    const now = new Date()
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)

    const expiringTrials = await db.user.findMany({
      where: {
        subscriptionStatus: SubscriptionStatus.TRIAL,
        trialEndsAt: {
          lte: threeDaysFromNow,
          gte: now
        }
      },
      include: { tenants: true }
    })

    for (const user of expiringTrials) {
      const daysUntil = user.trialEndsAt 
        ? Math.ceil((user.trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        : 0

      if ([3, 1].includes(daysUntil)) {
        for (const tenant of user.tenants) {
          await NotificationService.sendTrialExpiryNotification(
            user.id,
            tenant.id,
            daysUntil
          )
        }
      }
    }

    // Handle expired trials
    const expiredTrials = await db.user.findMany({
      where: {
        subscriptionStatus: SubscriptionStatus.TRIAL,
        trialEndsAt: { lt: now }
      }
    })

    for (const user of expiredTrials) {
      await SubscriptionManager.handleSubscriptionExpiry(user.id)
    }
  }

  /**
   * Check grace periods
   */
  private static async checkGracePeriods(): Promise<void> {
    const now = new Date()
    const gracePeriodEnd = new Date(now.getTime() - GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000)

    const endedGracePeriods = await db.user.findMany({
      where: {
        subscriptionStatus: SubscriptionStatus.GRACE_PERIOD,
        subscriptionEndsAt: { lt: gracePeriodEnd }
      }
    })

    for (const user of endedGracePeriods) {
      await SubscriptionManager.handleGracePeriodExpiry(user.id)
    }
  }

  /**
   * Check suspended accounts for data deletion
   */
  private static async checkSuspendedAccounts(): Promise<void> {
    const now = new Date()
    const dataRetentionEnd = new Date(now.getTime() - DATA_RETENTION_DAYS * 24 * 60 * 60 * 1000)

    const accountsForDeletion = await db.user.findMany({
      where: {
        subscriptionStatus: SubscriptionStatus.SUSPENDED,
        updatedAt: { lt: dataRetentionEnd }
      }
    })

    for (const user of accountsForDeletion) {
      console.log(`🗑️ Deleting data for suspended user: ${user.id}`)
      // In a real implementation, you would carefully delete user data
      // while following data protection regulations
    }
  }

  /**
   * Cleanup expired data
   */
  private static async cleanupExpiredData(): Promise<void> {
    // Clean up old audit logs, expired sessions, etc.
    console.log('🧹 Cleaning up expired data...')
  }
}