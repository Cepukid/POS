import { RealtimePublisher, EventType } from './realtime'
import { CacheManager, CACHE_TTL, CACHE_KEYS } from './redis'
import { SubscriptionStatus } from '../middleware/subscription'

/**
 * Notification types
 */
export enum NotificationType {
  // Subscription notifications
  TRIAL_EXPIRING = 'TRIAL_EXPIRING',
  SUBSCRIPTION_EXPIRING = 'SUBSCRIPTION_EXPIRING',
  SUBSCRIPTION_EXPIRED = 'SUBSCRIPTION_EXPIRED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  PAYMENT_SUCCESSFUL = 'PAYMENT_SUCCESSFUL',
  GRACE_PERIOD_ENDING = 'GRACE_PERIOD_ENDING',
  
  // System notifications
  MAINTENANCE_SCHEDULED = 'MAINTENANCE_SCHEDULED',
  FEATURE_RELEASED = 'FEATURE_RELEASED',
  SYSTEM_UPDATE = 'SYSTEM_UPDATE',
  
  // Business notifications
  LOW_STOCK = 'LOW_STOCK',
  ORDER_RECEIVED = 'ORDER_RECEIVED',
  DAILY_REPORT = 'DAILY_REPORT',
  WEEKLY_REPORT = 'WEEKLY_REPORT',
  
  // Account notifications
  LOGIN_FROM_NEW_DEVICE = 'LOGIN_FROM_NEW_DEVICE',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  EMAIL_CHANGED = 'EMAIL_CHANGED',
}

/**
 * Notification priority levels
 */
export enum NotificationPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  URGENT = 'urgent'
}

/**
 * Notification channel types
 */
export enum NotificationChannel {
  IN_APP = 'in_app',
  EMAIL = 'email',
  SMS = 'sms',
  PUSH = 'push'
}

/**
 * Notification interface
 */
interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  priority: NotificationPriority
  channels: NotificationChannel[]
  recipientId: string
  recipientType: 'user' | 'admin'
  tenantId?: string
  data?: Record<string, any>
  sentAt: Date
  readAt?: Date
  expiresAt?: Date
  actionUrl?: string
  actionLabel?: string
}

/**
 * Notification service for managing all types of notifications
 */
export class NotificationService {
  /**
   * Send notification to user
   */
  static async sendNotification(notification: Omit<Notification, 'id' | 'sentAt'>): Promise<void> {
    const fullNotification: Notification = {
      id: generateNotificationId(),
      sentAt: new Date(),
      ...notification,
    }

    // Store notification for in-app display
    await this.storeNotification(fullNotification)

    // Send via different channels
    for (const channel of notification.channels) {
      switch (channel) {
        case NotificationChannel.IN_APP:
          await this.sendInAppNotification(fullNotification)
          break
        case NotificationChannel.EMAIL:
          await this.sendEmailNotification(fullNotification)
          break
        case NotificationChannel.SMS:
          await this.sendSMSNotification(fullNotification)
          break
        case NotificationChannel.PUSH:
          await this.sendPushNotification(fullNotification)
          break
      }
    }

    // Publish real-time event
    await RealtimePublisher.publishNotificationEvent(
      EventType.NOTIFICATION_SENT,
      {
        notificationId: fullNotification.id,
        recipientId: notification.recipientId,
        recipientType: notification.recipientType,
        title: notification.title,
        message: notification.message,
        category: notification.type,
        priority: notification.priority,
      },
      { type: 'system' }
    )
  }

  /**
   * Send subscription expiry notification
   */
  static async sendSubscriptionExpiryNotification(
    userId: string, 
    tenantId: string,
    daysUntilExpiry: number,
    planName: string
  ): Promise<void> {
    const isExpired = daysUntilExpiry <= 0
    const type = isExpired ? NotificationType.SUBSCRIPTION_EXPIRED : NotificationType.SUBSCRIPTION_EXPIRING
    
    let title: string
    let message: string
    
    if (isExpired) {
      title = 'Subscription Expired'
      message = `Your ${planName} subscription has expired. Please renew to continue using all features.`
    } else {
      title = `Subscription Expiring Soon`
      message = `Your ${planName} subscription expires in ${daysUntilExpiry} day${daysUntilExpiry > 1 ? 's' : ''}. Renew now to avoid interruption.`
    }

    await this.sendNotification({
      type,
      title,
      message,
      priority: isExpired ? NotificationPriority.URGENT : NotificationPriority.HIGH,
      channels: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
      recipientId: userId,
      recipientType: 'user',
      tenantId,
      actionUrl: '/billing',
      actionLabel: isExpired ? 'Renew Now' : 'View Billing',
      expiresAt: isExpired ? undefined : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      data: {
        daysUntilExpiry,
        planName,
        isExpired
      }
    })
  }

  /**
   * Send trial expiry notification
   */
  static async sendTrialExpiryNotification(
    userId: string,
    tenantId: string,
    daysUntilExpiry: number
  ): Promise<void> {
    const title = `Trial Ending Soon`
    const message = `Your free trial expires in ${daysUntilExpiry} day${daysUntilExpiry > 1 ? 's' : ''}. Upgrade now to keep your data and continue using all features.`

    await this.sendNotification({
      type: NotificationType.TRIAL_EXPIRING,
      title,
      message,
      priority: daysUntilExpiry <= 1 ? NotificationPriority.URGENT : NotificationPriority.HIGH,
      channels: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
      recipientId: userId,
      recipientType: 'user',
      tenantId,
      actionUrl: '/upgrade',
      actionLabel: 'Upgrade Now',
      data: {
        daysUntilExpiry
      }
    })
  }

  /**
   * Send grace period notification
   */
  static async sendGracePeriodNotification(
    userId: string,
    tenantId: string,
    daysUntilSuspension: number
  ): Promise<void> {
    const title = `Account Suspension Warning`
    const message = `Your account will be suspended in ${daysUntilSuspension} day${daysUntilSuspension > 1 ? 's' : ''} due to expired subscription. Renew now to avoid data loss.`

    await this.sendNotification({
      type: NotificationType.GRACE_PERIOD_ENDING,
      title,
      message,
      priority: NotificationPriority.URGENT,
      channels: [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.SMS],
      recipientId: userId,
      recipientType: 'user',
      tenantId,
      actionUrl: '/billing',
      actionLabel: 'Renew Subscription',
      data: {
        daysUntilSuspension
      }
    })
  }

  /**
   * Send payment failed notification
   */
  static async sendPaymentFailedNotification(
    userId: string,
    tenantId: string,
    amount: number,
    currency: string,
    planName: string
  ): Promise<void> {
    await this.sendNotification({
      type: NotificationType.PAYMENT_FAILED,
      title: 'Payment Failed',
      message: `We couldn't process your payment of ${currency} ${amount} for your ${planName} subscription. Please update your payment method.`,
      priority: NotificationPriority.HIGH,
      channels: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
      recipientId: userId,
      recipientType: 'user',
      tenantId,
      actionUrl: '/billing/payment-methods',
      actionLabel: 'Update Payment Method',
      data: {
        amount,
        currency,
        planName
      }
    })
  }

  /**
   * Send payment successful notification
   */
  static async sendPaymentSuccessfulNotification(
    userId: string,
    tenantId: string,
    amount: number,
    currency: string,
    planName: string,
    nextBillingDate: Date
  ): Promise<void> {
    await this.sendNotification({
      type: NotificationType.PAYMENT_SUCCESSFUL,
      title: 'Payment Successful',
      message: `Thank you! Your payment of ${currency} ${amount} for ${planName} has been processed. Next billing: ${nextBillingDate.toLocaleDateString()}.`,
      priority: NotificationPriority.MEDIUM,
      channels: [NotificationChannel.IN_APP, NotificationChannel.EMAIL],
      recipientId: userId,
      recipientType: 'user',
      tenantId,
      actionUrl: '/billing/history',
      actionLabel: 'View Receipt',
      data: {
        amount,
        currency,
        planName,
        nextBillingDate: nextBillingDate.toISOString()
      }
    })
  }

  /**
   * Send low stock notification
   */
  static async sendLowStockNotification(
    userId: string,
    tenantId: string,
    productName: string,
    currentStock: number,
    minimumStock: number
  ): Promise<void> {
    await this.sendNotification({
      type: NotificationType.LOW_STOCK,
      title: 'Low Stock Alert',
      message: `${productName} is running low (${currentStock} left, minimum: ${minimumStock}). Consider restocking soon.`,
      priority: NotificationPriority.MEDIUM,
      channels: [NotificationChannel.IN_APP],
      recipientId: userId,
      recipientType: 'user',
      tenantId,
      actionUrl: `/products?search=${encodeURIComponent(productName)}`,
      actionLabel: 'Manage Inventory',
      data: {
        productName,
        currentStock,
        minimumStock
      }
    })
  }

  /**
   * Get notifications for user
   */
  static async getNotifications(
    userId: string, 
    options: {
      type?: 'user' | 'admin'
      limit?: number
      unreadOnly?: boolean
      types?: NotificationType[]
    } = {}
  ): Promise<Notification[]> {
    const cacheKey = CacheManager.key(CACHE_KEYS.USER, userId, 'notifications', JSON.stringify(options))
    
    // Try cache first
    const cached = await CacheManager.get<Notification[]>(cacheKey)
    if (cached) {
      return cached
    }

    // Get from storage (Redis sorted set for efficient querying)
    const notificationKey = `notifications:${options.type || 'user'}:${userId}`
    const notificationIds = await CacheManager.get<string[]>(notificationKey) || []
    
    const notifications: Notification[] = []
    for (const id of notificationIds.slice(0, options.limit || 50)) {
      const notification = await this.getNotificationById(id)
      if (notification) {
        // Filter by criteria
        if (options.unreadOnly && notification.readAt) continue
        if (options.types && !options.types.includes(notification.type)) continue
        
        notifications.push(notification)
      }
    }

    // Cache results for a short time
    await CacheManager.set(cacheKey, notifications, CACHE_TTL.SHORT)
    
    return notifications
  }

  /**
   * Mark notification as read
   */
  static async markAsRead(notificationId: string, userId: string): Promise<void> {
    const notification = await this.getNotificationById(notificationId)
    
    if (notification && notification.recipientId === userId && !notification.readAt) {
      notification.readAt = new Date()
      await this.storeNotification(notification)

      // Publish real-time event
      await RealtimePublisher.publishNotificationEvent(
        EventType.NOTIFICATION_READ,
        {
          notificationId,
          recipientId: userId,
          recipientType: notification.recipientType,
          title: notification.title,
          message: notification.message,
          category: notification.type,
          priority: notification.priority,
          readAt: notification.readAt.getTime(),
        },
        { type: 'system' }
      )

      // Invalidate cache
      await CacheManager.delPattern(`${CACHE_KEYS.USER}:${userId}:notifications*`)
    }
  }

  /**
   * Get unread notification count
   */
  static async getUnreadCount(userId: string, type: 'user' | 'admin' = 'user'): Promise<number> {
    const cacheKey = `unread_count:${type}:${userId}`
    
    const cached = await CacheManager.get<number>(cacheKey)
    if (cached !== null) {
      return cached
    }

    const notifications = await this.getNotifications(userId, { type, unreadOnly: true })
    const count = notifications.length

    // Cache for a short time
    await CacheManager.set(cacheKey, count, CACHE_TTL.SHORT)
    
    return count
  }

  /**
   * Store notification in Redis
   */
  private static async storeNotification(notification: Notification): Promise<void> {
    const notificationKey = `notification:${notification.id}`
    await CacheManager.set(notificationKey, notification, CACHE_TTL.VERY_LONG)

    // Add to user's notification list
    const userNotificationsKey = `notifications:${notification.recipientType}:${notification.recipientId}`
    const existing = await CacheManager.get<string[]>(userNotificationsKey) || []
    existing.unshift(notification.id)
    
    // Keep only last 100 notifications
    const limited = existing.slice(0, 100)
    await CacheManager.set(userNotificationsKey, limited, CACHE_TTL.VERY_LONG)

    // Update unread count cache
    const unreadKey = `unread_count:${notification.recipientType}:${notification.recipientId}`
    await CacheManager.del(unreadKey)
  }

  /**
   * Get notification by ID
   */
  private static async getNotificationById(id: string): Promise<Notification | null> {
    const notificationKey = `notification:${id}`
    return await CacheManager.get<Notification>(notificationKey)
  }

  /**
   * Send in-app notification
   */
  private static async sendInAppNotification(notification: Notification): Promise<void> {
    // Already handled by storeNotification and real-time events
  }

  /**
   * Send email notification (placeholder)
   */
  private static async sendEmailNotification(notification: Notification): Promise<void> {
    // TODO: Implement email service integration
    console.log('📧 Email notification:', notification.title, 'to', notification.recipientId)
  }

  /**
   * Send SMS notification (placeholder)
   */
  private static async sendSMSNotification(notification: Notification): Promise<void> {
    // TODO: Implement SMS service integration
    console.log('📱 SMS notification:', notification.title, 'to', notification.recipientId)
  }

  /**
   * Send push notification (placeholder)
   */
  private static async sendPushNotification(notification: Notification): Promise<void> {
    // TODO: Implement push notification service
    console.log('🔔 Push notification:', notification.title, 'to', notification.recipientId)
  }
}

/**
 * Notification scheduler for automated notifications
 */
export class NotificationScheduler {
  /**
   * Schedule subscription expiry checks
   */
  static async scheduleSubscriptionChecks(): Promise<void> {
    // This would typically be called by a cron job or background worker
    console.log('🔄 Checking subscription expiry...')

    const now = new Date()
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)
    const oneDayFromNow = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000)

    // Check for expiring subscriptions (7 days)
    const expiringIn7Days = await this.getExpiringSubscriptions(sevenDaysFromNow)
    for (const sub of expiringIn7Days) {
      await NotificationService.sendSubscriptionExpiryNotification(
        sub.userId, sub.tenantId, 7, sub.planName
      )
    }

    // Check for expiring subscriptions (3 days)
    const expiringIn3Days = await this.getExpiringSubscriptions(threeDaysFromNow)
    for (const sub of expiringIn3Days) {
      await NotificationService.sendSubscriptionExpiryNotification(
        sub.userId, sub.tenantId, 3, sub.planName
      )
    }

    // Check for expiring subscriptions (1 day)
    const expiringIn1Day = await this.getExpiringSubscriptions(oneDayFromNow)
    for (const sub of expiringIn1Day) {
      await NotificationService.sendSubscriptionExpiryNotification(
        sub.userId, sub.tenantId, 1, sub.planName
      )
    }

    // Check for expiring trials
    const expiringTrials = await this.getExpiringTrials(threeDaysFromNow)
    for (const trial of expiringTrials) {
      const daysUntil = Math.ceil((trial.trialEndsAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      await NotificationService.sendTrialExpiryNotification(
        trial.userId, trial.tenantId, daysUntil
      )
    }

    // Check grace period endings
    const gracePeriodEndings = await this.getGracePeriodEndings()
    for (const grace of gracePeriodEndings) {
      const daysUntil = Math.ceil((grace.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 1000))
      await NotificationService.sendGracePeriodNotification(
        grace.userId, grace.tenantId, daysUntil
      )
    }
  }

  /**
   * Get expiring subscriptions (placeholder)
   */
  private static async getExpiringSubscriptions(beforeDate: Date): Promise<Array<{
    userId: string
    tenantId: string
    planName: string
  }>> {
    // TODO: Implement actual database query
    return []
  }

  /**
   * Get expiring trials (placeholder)
   */
  private static async getExpiringTrials(beforeDate: Date): Promise<Array<{
    userId: string
    tenantId: string
    trialEndsAt: Date
  }>> {
    // TODO: Implement actual database query
    return []
  }

  /**
   * Get grace period endings (placeholder)
   */
  private static async getGracePeriodEndings(): Promise<Array<{
    userId: string
    tenantId: string
    endDate: Date
  }>> {
    // TODO: Implement actual database query
    return []
  }
}

/**
 * Generate unique notification ID
 */
function generateNotificationId(): string {
  return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}