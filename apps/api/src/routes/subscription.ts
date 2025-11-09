import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../lib/db'
import { requireAuth, requireOwner } from '../middleware/auth'
import { subscriptionMiddleware, SubscriptionChecker, SubscriptionStatus } from '../middleware/subscription'
import { SubscriptionManager } from '../lib/subscription-manager'

const subscription = new Hono()

// Apply middleware to all routes
subscription.use('*', requireAuth, requireOwner, subscriptionMiddleware())

// Get current subscription status
subscription.get('/status', async (c) => {
  try {
    const user = c.get('user')
    const subscriptionInfo = c.get('subscription')

    if (!subscriptionInfo) {
      return c.json({ error: 'Subscription information not available' }, 500)
    }

    // Get detailed account status
    const accountStatus = await SubscriptionManager.getAccountStatus(user.id)
    
    // Get usage summary
    const usageSummary = await SubscriptionChecker.getUsageSummary(user.id)

    // Get warning message if any
    const warningMessage = SubscriptionChecker.getWarningMessage(subscriptionInfo)

    // Check if subscription needs attention
    const needsAttention = SubscriptionChecker.needsAttention(subscriptionInfo)

    return c.json({
      success: true,
      data: {
        status: subscriptionInfo.status,
        planId: subscriptionInfo.planId,
        planName: subscriptionInfo.planName,
        isExpired: subscriptionInfo.isExpired,
        daysUntilExpiry: subscriptionInfo.daysUntilExpiry,
        gracePeriodEnds: subscriptionInfo.gracePeriodEnds,
        nextBillingDate: subscriptionInfo.nextBillingDate,
        limits: subscriptionInfo.limits,
        usage: usageSummary,
        warnings: accountStatus.warnings,
        availableActions: accountStatus.actions,
        needsAttention,
        warningMessage,
        features: SubscriptionChecker.getAvailableFeatures(subscriptionInfo),
      }
    })
  } catch (error) {
    console.error('Get subscription status error:', error)
    return c.json({ error: 'Failed to fetch subscription status' }, 500)
  }
})

// Get subscription history
subscription.get('/history', async (c) => {
  try {
    const user = c.get('user')

    const subscriptions = await db.subscription.findMany({
      where: { userId: user.id },
      include: {
        plan: {
          select: {
            name: true,
            features: true,
            maxTenants: true,
            maxStaffPerTenant: true,
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    return c.json({
      success: true,
      data: subscriptions.map(sub => ({
        id: sub.id,
        status: sub.status,
        plan: sub.plan,
        amount: Number(sub.amount),
        currency: sub.currency,
        startDate: sub.startDate,
        endDate: sub.endDate,
        paymentMethod: sub.paymentMethod,
        externalSubscriptionId: sub.externalSubscriptionId,
        createdAt: sub.createdAt,
      }))
    })
  } catch (error) {
    console.error('Get subscription history error:', error)
    return c.json({ error: 'Failed to fetch subscription history' }, 500)
  }
})

// Start free trial
subscription.post('/trial', async (c) => {
  try {
    const user = c.get('user')

    // Check if user already had a trial
    if (user.trialEndsAt) {
      return c.json({ error: 'Trial already used' }, 400)
    }

    // Check if user has active subscription
    const activeSubscription = await db.subscription.findFirst({
      where: {
        userId: user.id,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.GRACE_PERIOD] }
      }
    })

    if (activeSubscription) {
      return c.json({ error: 'Active subscription exists' }, 400)
    }

    await SubscriptionManager.startFreeTrial(user.id)

    return c.json({
      success: true,
      message: 'Free trial started successfully',
      data: {
        trialDays: 14,
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
      }
    })
  } catch (error) {
    console.error('Start trial error:', error)
    return c.json({ error: 'Failed to start trial' }, 500)
  }
})

// Upgrade plan
subscription.post('/upgrade', 
  zValidator('json', z.object({
    planId: z.string(),
    paymentMethod: z.string().optional(),
  })),
  async (c) => {
    try {
      const user = c.get('user')
      const { planId, paymentMethod } = c.req.valid('json')

      // Verify plan exists and is active
      const plan = await db.plan.findUnique({
        where: { id: planId, isActive: true }
      })

      if (!plan) {
        return c.json({ error: 'Plan not found' }, 404)
      }

      // Check if it's actually an upgrade
      const currentSubscription = await db.subscription.findFirst({
        where: {
          userId: user.id,
          status: SubscriptionStatus.ACTIVE
        },
        include: { plan: true }
      })

      if (currentSubscription && Number(plan.price) <= Number(currentSubscription.plan.price)) {
        return c.json({ error: 'Please use downgrade endpoint for lower-tier plans' }, 400)
      }

      await SubscriptionManager.upgradePlan(user.id, planId, paymentMethod)

      return c.json({
        success: true,
        message: 'Plan upgraded successfully',
        data: {
          planId,
          planName: plan.name,
          amount: Number(plan.price),
          currency: plan.currency,
        }
      })
    } catch (error) {
      console.error('Upgrade plan error:', error)
      return c.json({ error: 'Failed to upgrade plan' }, 500)
    }
  }
)

// Downgrade plan (at end of current billing cycle)
subscription.post('/downgrade',
  zValidator('json', z.object({
    planId: z.string(),
    immediateDowngrade: z.boolean().optional().default(false),
  })),
  async (c) => {
    try {
      const user = c.get('user')
      const { planId, immediateDowngrade } = c.req.valid('json')

      // Verify plan exists and is active
      const plan = await db.plan.findUnique({
        where: { id: planId, isActive: true }
      })

      if (!plan) {
        return c.json({ error: 'Plan not found' }, 404)
      }

      const currentSubscription = await db.subscription.findFirst({
        where: {
          userId: user.id,
          status: SubscriptionStatus.ACTIVE
        },
        include: { plan: true }
      })

      if (!currentSubscription) {
        return c.json({ error: 'No active subscription found' }, 400)
      }

      if (Number(plan.price) >= Number(currentSubscription.plan.price)) {
        return c.json({ error: 'Please use upgrade endpoint for higher-tier plans' }, 400)
      }

      if (immediateDowngrade) {
        // Immediate downgrade
        await SubscriptionManager.upgradePlan(user.id, planId, 'downgrade_immediate')
        
        return c.json({
          success: true,
          message: 'Plan downgraded successfully',
          data: {
            planId,
            planName: plan.name,
            amount: Number(plan.price),
            currency: plan.currency,
            effectiveDate: new Date(),
          }
        })
      } else {
        // Schedule downgrade at end of billing cycle
        await db.subscription.update({
          where: { id: currentSubscription.id },
          data: {
            // In a real implementation, you'd have a scheduledPlanChange field
            // For now, we'll just note it in the external ID
            externalSubscriptionId: `scheduled_downgrade_${planId}`
          }
        })

        return c.json({
          success: true,
          message: 'Downgrade scheduled for end of billing cycle',
          data: {
            currentPlan: currentSubscription.plan.name,
            scheduledPlan: plan.name,
            effectiveDate: currentSubscription.endDate,
          }
        })
      }
    } catch (error) {
      console.error('Downgrade plan error:', error)
      return c.json({ error: 'Failed to downgrade plan' }, 500)
    }
  }
)

// Cancel subscription
subscription.post('/cancel',
  zValidator('json', z.object({
    reason: z.string().optional(),
    cancelImmediately: z.boolean().optional().default(false),
  })),
  async (c) => {
    try {
      const user = c.get('user')
      const { reason, cancelImmediately } = c.req.valid('json')

      const currentSubscription = await db.subscription.findFirst({
        where: {
          userId: user.id,
          status: SubscriptionStatus.ACTIVE
        },
        include: { plan: true }
      })

      if (!currentSubscription) {
        return c.json({ error: 'No active subscription found' }, 400)
      }

      if (cancelImmediately) {
        // Immediate cancellation - suspend account
        await SubscriptionManager.suspendAccount(user.id, 'ADMIN_ACTION', {
          cancelReason: reason,
          cancelledAt: new Date()
        })

        return c.json({
          success: true,
          message: 'Subscription cancelled immediately',
          data: {
            effectiveDate: new Date(),
            refundEligible: false, // Would need to check actual refund policy
          }
        })
      } else {
        // Cancel at end of billing cycle
        await db.subscription.update({
          where: { id: currentSubscription.id },
          data: {
            status: SubscriptionStatus.CANCELLED,
            // Store cancellation reason in external ID for now
            externalSubscriptionId: `cancelled_${reason || 'no_reason'}`
          }
        })

        return c.json({
          success: true,
          message: 'Subscription cancelled. Access continues until end of billing period.',
          data: {
            effectiveDate: currentSubscription.endDate,
            daysRemaining: Math.ceil(
              (currentSubscription.endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
            ),
          }
        })
      }
    } catch (error) {
      console.error('Cancel subscription error:', error)
      return c.json({ error: 'Failed to cancel subscription' }, 500)
    }
  }
)

// Reactivate suspended account
subscription.post('/reactivate',
  zValidator('json', z.object({
    planId: z.string(),
    paymentMethod: z.string().optional(),
  })),
  async (c) => {
    try {
      const user = c.get('user')
      const { planId, paymentMethod } = c.req.valid('json')

      // Check if account is actually suspended
      if (user.subscriptionStatus !== SubscriptionStatus.SUSPENDED && 
          user.subscriptionStatus !== SubscriptionStatus.EXPIRED) {
        return c.json({ error: 'Account is not suspended' }, 400)
      }

      // Verify plan exists and is active
      const plan = await db.plan.findUnique({
        where: { id: planId, isActive: true }
      })

      if (!plan) {
        return c.json({ error: 'Plan not found' }, 404)
      }

      await SubscriptionManager.reactivateAccount(user.id, planId)

      return c.json({
        success: true,
        message: 'Account reactivated successfully',
        data: {
          planId,
          planName: plan.name,
          amount: Number(plan.price),
          currency: plan.currency,
          reactivatedAt: new Date(),
        }
      })
    } catch (error) {
      console.error('Reactivate account error:', error)
      return c.json({ error: 'Failed to reactivate account' }, 500)
    }
  }
)

// Handle payment failure notification (webhook)
subscription.post('/payment-failed',
  zValidator('json', z.object({
    subscriptionId: z.string(),
    amount: z.number(),
    currency: z.string().optional(),
    failureReason: z.string().optional(),
  })),
  async (c) => {
    try {
      const { subscriptionId, amount, currency, failureReason } = c.req.valid('json')

      const dbSubscription = await db.subscription.findUnique({
        where: { id: subscriptionId },
        include: { user: true, plan: true }
      })

      if (!dbSubscription) {
        return c.json({ error: 'Subscription not found' }, 404)
      }

      await SubscriptionManager.handlePaymentFailure(
        dbSubscription.userId, 
        subscriptionId, 
        amount
      )

      return c.json({
        success: true,
        message: 'Payment failure handled'
      })
    } catch (error) {
      console.error('Handle payment failure error:', error)
      return c.json({ error: 'Failed to handle payment failure' }, 500)
    }
  }
)

// Get available plans for upgrade/downgrade
subscription.get('/plans', async (c) => {
  try {
    const user = c.get('user')
    const subscriptionInfo = c.get('subscription')

    const plans = await db.plan.findMany({
      where: { isActive: true },
      orderBy: { price: 'asc' }
    })

    return c.json({
      success: true,
      data: plans.map(plan => ({
        id: plan.id,
        name: plan.name,
        description: plan.description,
        price: Number(plan.price),
        yearlyPrice: plan.yearlyPrice ? Number(plan.yearlyPrice) : null,
        currency: plan.currency,
        billingCycle: plan.billingCycle,
        maxTenants: plan.maxTenants,
        maxStaffPerTenant: plan.maxStaffPerTenant,
        features: plan.features,
        isPopular: plan.isPopular,
        isCurrent: plan.id === subscriptionInfo?.planId,
        isUpgrade: subscriptionInfo?.planId ? Number(plan.price) > Number(
          plans.find(p => p.id === subscriptionInfo.planId)?.price || 0
        ) : true,
        isDowngrade: subscriptionInfo?.planId ? Number(plan.price) < Number(
          plans.find(p => p.id === subscriptionInfo.planId)?.price || 0
        ) : false,
      })),
      currentPlan: subscriptionInfo?.planId
    })
  } catch (error) {
    console.error('Get plans error:', error)
    return c.json({ error: 'Failed to fetch plans' }, 500)
  }
})

// Get notification preferences
subscription.get('/notifications', async (c) => {
  try {
    const user = c.get('user')

    // Get user's notification preferences from settings
    // For now, return default preferences
    const preferences = {
      trialExpiring: true,
      subscriptionExpiring: true,
      paymentFailed: true,
      paymentSuccessful: false,
      gracePeriodWarning: true,
      planLimitReached: true,
      lowStock: true,
      newOrders: false,
      dailyReport: false,
      weeklyReport: false,
      channels: {
        email: true,
        inApp: true,
        sms: false,
        push: false,
      }
    }

    return c.json({
      success: true,
      data: preferences
    })
  } catch (error) {
    console.error('Get notification preferences error:', error)
    return c.json({ error: 'Failed to fetch notification preferences' }, 500)
  }
})

// Update notification preferences
subscription.patch('/notifications',
  zValidator('json', z.object({
    trialExpiring: z.boolean().optional(),
    subscriptionExpiring: z.boolean().optional(),
    paymentFailed: z.boolean().optional(),
    paymentSuccessful: z.boolean().optional(),
    gracePeriodWarning: z.boolean().optional(),
    planLimitReached: z.boolean().optional(),
    lowStock: z.boolean().optional(),
    newOrders: z.boolean().optional(),
    dailyReport: z.boolean().optional(),
    weeklyReport: z.boolean().optional(),
    channels: z.object({
      email: z.boolean().optional(),
      inApp: z.boolean().optional(),
      sms: z.boolean().optional(),
      push: z.boolean().optional(),
    }).optional(),
  })),
  async (c) => {
    try {
      const user = c.get('user')
      const preferences = c.req.valid('json')

      // In a real implementation, you'd save these to a user_preferences table
      // For now, just return success
      console.log(`Updated notification preferences for user ${user.id}:`, preferences)

      return c.json({
        success: true,
        message: 'Notification preferences updated',
        data: preferences
      })
    } catch (error) {
      console.error('Update notification preferences error:', error)
      return c.json({ error: 'Failed to update notification preferences' }, 500)
    }
  }
)

export default subscription