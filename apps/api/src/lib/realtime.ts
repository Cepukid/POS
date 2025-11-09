import { PubSubManager } from './redis'

/**
 * Real-time event channels
 */
export const CHANNELS = {
  // Tenant-specific channels
  TENANT: (tenantId: string) => `tenant:${tenantId}`,
  TENANT_ORDERS: (tenantId: string) => `tenant:${tenantId}:orders`,
  TENANT_INVENTORY: (tenantId: string) => `tenant:${tenantId}:inventory`,
  TENANT_USERS: (tenantId: string) => `tenant:${tenantId}:users`,
  
  // Admin channels
  ADMIN: 'admin',
  ADMIN_SYSTEM: 'admin:system',
  ADMIN_ANALYTICS: 'admin:analytics',
  
  // System-wide channels
  SYSTEM_HEALTH: 'system:health',
  SYSTEM_NOTIFICATIONS: 'system:notifications',
  
  // User-specific channels
  USER: (userId: string) => `user:${userId}`,
  USER_NOTIFICATIONS: (userId: string) => `user:${userId}:notifications`,
} as const

/**
 * Event types for real-time updates
 */
export enum EventType {
  // Order events
  ORDER_CREATED = 'order.created',
  ORDER_UPDATED = 'order.updated',
  ORDER_STATUS_CHANGED = 'order.status_changed',
  ORDER_PAYMENT_RECEIVED = 'order.payment_received',
  
  // Inventory events
  PRODUCT_CREATED = 'product.created',
  PRODUCT_UPDATED = 'product.updated',
  PRODUCT_DELETED = 'product.deleted',
  STOCK_UPDATED = 'stock.updated',
  STOCK_LOW = 'stock.low',
  STOCK_OUT = 'stock.out',
  
  // User events
  USER_JOINED = 'user.joined',
  USER_LEFT = 'user.left',
  USER_STATUS_CHANGED = 'user.status_changed',
  
  // System events
  SYSTEM_MAINTENANCE = 'system.maintenance',
  SYSTEM_UPDATE = 'system.update',
  SYSTEM_ALERT = 'system.alert',
  
  // Admin events
  TENANT_CREATED = 'tenant.created',
  TENANT_UPDATED = 'tenant.updated',
  TENANT_SUSPENDED = 'tenant.suspended',
  ADMIN_ACTION = 'admin.action',
  
  // Notification events
  NOTIFICATION_SENT = 'notification.sent',
  NOTIFICATION_READ = 'notification.read',
}

/**
 * Event data interfaces
 */
interface BaseEvent {
  id: string
  type: EventType
  timestamp: number
  source: {
    type: 'system' | 'user' | 'admin'
    id?: string
    name?: string
  }
  tenantId?: string
  metadata?: Record<string, any>
}

interface OrderEvent extends BaseEvent {
  type: EventType.ORDER_CREATED | EventType.ORDER_UPDATED | EventType.ORDER_STATUS_CHANGED | EventType.ORDER_PAYMENT_RECEIVED
  data: {
    orderId: string
    orderNumber: string
    status: string
    total: number
    customerId?: string
    customerName?: string
    items: Array<{
      productId: string
      productName: string
      quantity: number
      price: number
    }>
    previousStatus?: string
    paymentAmount?: number
  }
}

interface InventoryEvent extends BaseEvent {
  type: EventType.PRODUCT_CREATED | EventType.PRODUCT_UPDATED | EventType.PRODUCT_DELETED | EventType.STOCK_UPDATED | EventType.STOCK_LOW | EventType.STOCK_OUT
  data: {
    productId: string
    productName: string
    categoryId?: string
    categoryName?: string
    currentStock?: number
    minimumStock?: number
    previousStock?: number
    stockChange?: number
    sku?: string
  }
}

interface UserEvent extends BaseEvent {
  type: EventType.USER_JOINED | EventType.USER_LEFT | EventType.USER_STATUS_CHANGED
  data: {
    userId: string
    userName: string
    userEmail: string
    role: string
    status: string
    previousStatus?: string
  }
}

interface SystemEvent extends BaseEvent {
  type: EventType.SYSTEM_MAINTENANCE | EventType.SYSTEM_UPDATE | EventType.SYSTEM_ALERT
  data: {
    message: string
    severity: 'info' | 'warning' | 'error' | 'critical'
    affectedServices?: string[]
    estimatedDuration?: number
    actionRequired?: boolean
  }
}

interface AdminEvent extends BaseEvent {
  type: EventType.TENANT_CREATED | EventType.TENANT_UPDATED | EventType.TENANT_SUSPENDED | EventType.ADMIN_ACTION
  data: {
    tenantId?: string
    tenantName?: string
    adminId: string
    adminName: string
    action: string
    details?: Record<string, any>
    reason?: string
  }
}

interface NotificationEvent extends BaseEvent {
  type: EventType.NOTIFICATION_SENT | EventType.NOTIFICATION_READ
  data: {
    notificationId: string
    recipientId: string
    recipientType: 'user' | 'admin'
    title: string
    message: string
    category: string
    priority: 'low' | 'medium' | 'high' | 'urgent'
    readAt?: number
  }
}

export type RealtimeEvent = OrderEvent | InventoryEvent | UserEvent | SystemEvent | AdminEvent | NotificationEvent

/**
 * Real-time event publisher
 */
export class RealtimePublisher {
  /**
   * Publish order event
   */
  static async publishOrderEvent(
    tenantId: string,
    type: EventType,
    orderData: any,
    source: BaseEvent['source']
  ): Promise<void> {
    const event: OrderEvent = {
      id: generateEventId(),
      type,
      timestamp: Date.now(),
      source,
      tenantId,
      data: orderData,
    }

    await Promise.all([
      PubSubManager.publish(CHANNELS.TENANT(tenantId), event),
      PubSubManager.publish(CHANNELS.TENANT_ORDERS(tenantId), event),
    ])
  }

  /**
   * Publish inventory event
   */
  static async publishInventoryEvent(
    tenantId: string,
    type: EventType,
    inventoryData: any,
    source: BaseEvent['source']
  ): Promise<void> {
    const event: InventoryEvent = {
      id: generateEventId(),
      type,
      timestamp: Date.now(),
      source,
      tenantId,
      data: inventoryData,
    }

    await Promise.all([
      PubSubManager.publish(CHANNELS.TENANT(tenantId), event),
      PubSubManager.publish(CHANNELS.TENANT_INVENTORY(tenantId), event),
    ])
  }

  /**
   * Publish user event
   */
  static async publishUserEvent(
    tenantId: string,
    type: EventType,
    userData: any,
    source: BaseEvent['source']
  ): Promise<void> {
    const event: UserEvent = {
      id: generateEventId(),
      type,
      timestamp: Date.now(),
      source,
      tenantId,
      data: userData,
    }

    await Promise.all([
      PubSubManager.publish(CHANNELS.TENANT(tenantId), event),
      PubSubManager.publish(CHANNELS.TENANT_USERS(tenantId), event),
      PubSubManager.publish(CHANNELS.USER(userData.userId), event),
    ])
  }

  /**
   * Publish system event
   */
  static async publishSystemEvent(
    type: EventType,
    systemData: any,
    source: BaseEvent['source']
  ): Promise<void> {
    const event: SystemEvent = {
      id: generateEventId(),
      type,
      timestamp: Date.now(),
      source,
      data: systemData,
    }

    await Promise.all([
      PubSubManager.publish(CHANNELS.SYSTEM_HEALTH, event),
      PubSubManager.publish(CHANNELS.SYSTEM_NOTIFICATIONS, event),
    ])
  }

  /**
   * Publish admin event
   */
  static async publishAdminEvent(
    type: EventType,
    adminData: any,
    source: BaseEvent['source']
  ): Promise<void> {
    const event: AdminEvent = {
      id: generateEventId(),
      type,
      timestamp: Date.now(),
      source,
      data: adminData,
    }

    await Promise.all([
      PubSubManager.publish(CHANNELS.ADMIN, event),
      PubSubManager.publish(CHANNELS.ADMIN_ANALYTICS, event),
    ])
  }

  /**
   * Publish notification event
   */
  static async publishNotificationEvent(
    type: EventType,
    notificationData: any,
    source: BaseEvent['source']
  ): Promise<void> {
    const event: NotificationEvent = {
      id: generateEventId(),
      type,
      timestamp: Date.now(),
      source,
      data: notificationData,
    }

    const channels = [
      CHANNELS.USER_NOTIFICATIONS(notificationData.recipientId),
      CHANNELS.SYSTEM_NOTIFICATIONS,
    ]

    if (notificationData.tenantId) {
      channels.push(CHANNELS.TENANT(notificationData.tenantId))
    }

    await Promise.all(
      channels.map(channel => PubSubManager.publish(channel, event))
    )
  }

  /**
   * Broadcast to all tenants
   */
  static async broadcast(
    event: RealtimeEvent,
    tenantIds?: string[]
  ): Promise<void> {
    if (tenantIds && tenantIds.length > 0) {
      await Promise.all(
        tenantIds.map(tenantId => 
          PubSubManager.publish(CHANNELS.TENANT(tenantId), event)
        )
      )
    } else {
      // Broadcast to system channel for global events
      await PubSubManager.publish(CHANNELS.SYSTEM_NOTIFICATIONS, event)
    }
  }
}

/**
 * Real-time event subscriber
 */
export class RealtimeSubscriber {
  /**
   * Subscribe to tenant events
   */
  static async subscribeTenant(
    tenantId: string,
    callback: (event: RealtimeEvent) => void
  ): Promise<void> {
    await PubSubManager.subscribe(CHANNELS.TENANT(tenantId), callback)
  }

  /**
   * Subscribe to order events for a tenant
   */
  static async subscribeOrders(
    tenantId: string,
    callback: (event: OrderEvent) => void
  ): Promise<void> {
    await PubSubManager.subscribe(CHANNELS.TENANT_ORDERS(tenantId), callback)
  }

  /**
   * Subscribe to inventory events for a tenant
   */
  static async subscribeInventory(
    tenantId: string,
    callback: (event: InventoryEvent) => void
  ): Promise<void> {
    await PubSubManager.subscribe(CHANNELS.TENANT_INVENTORY(tenantId), callback)
  }

  /**
   * Subscribe to user events for a tenant
   */
  static async subscribeUsers(
    tenantId: string,
    callback: (event: UserEvent) => void
  ): Promise<void> {
    await PubSubManager.subscribe(CHANNELS.TENANT_USERS(tenantId), callback)
  }

  /**
   * Subscribe to user-specific events
   */
  static async subscribeUser(
    userId: string,
    callback: (event: RealtimeEvent) => void
  ): Promise<void> {
    await PubSubManager.subscribe(CHANNELS.USER(userId), callback)
  }

  /**
   * Subscribe to admin events
   */
  static async subscribeAdmin(
    callback: (event: AdminEvent) => void
  ): Promise<void> {
    await PubSubManager.subscribe(CHANNELS.ADMIN, callback)
  }

  /**
   * Subscribe to system events
   */
  static async subscribeSystem(
    callback: (event: SystemEvent) => void
  ): Promise<void> {
    await PubSubManager.subscribe(CHANNELS.SYSTEM_HEALTH, callback)
  }

  /**
   * Subscribe to notification events
   */
  static async subscribeNotifications(
    userId: string,
    callback: (event: NotificationEvent) => void
  ): Promise<void> {
    await PubSubManager.subscribe(CHANNELS.USER_NOTIFICATIONS(userId), callback)
  }
}

/**
 * Generate unique event ID
 */
function generateEventId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

/**
 * Real-time event history (for debugging and analytics)
 */
export class EventHistory {
  /**
   * Store event in history
   */
  static async storeEvent(event: RealtimeEvent): Promise<void> {
    // In production, you might want to store this in a time-series database
    // For now, we'll use Redis with TTL
    const historyKey = `event_history:${event.tenantId || 'system'}:${event.type}`
    
    // Get existing history
    const history = await PubSubManager.redisPub.lrange(historyKey, 0, 99) // Keep last 100 events
    
    // Add new event
    await PubSubManager.redisPub.lpush(historyKey, JSON.stringify(event))
    
    // Trim to keep only last 100
    await PubSubManager.redisPub.ltrim(historyKey, 0, 99)
    
    // Set TTL to 7 days
    await PubSubManager.redisPub.expire(historyKey, 7 * 24 * 60 * 60)
  }

  /**
   * Get event history
   */
  static async getHistory(
    tenantId: string,
    eventType?: EventType,
    limit: number = 50
  ): Promise<RealtimeEvent[]> {
    const historyKey = eventType 
      ? `event_history:${tenantId}:${eventType}`
      : `event_history:${tenantId}:*`

    if (eventType) {
      const events = await PubSubManager.redisPub.lrange(historyKey, 0, limit - 1)
      return events.map(event => JSON.parse(event))
    } else {
      // Get history from all event types (more complex query)
      const keys = await PubSubManager.redisPub.keys(`event_history:${tenantId}:*`)
      const allEvents: RealtimeEvent[] = []
      
      for (const key of keys) {
        const events = await PubSubManager.redisPub.lrange(key, 0, limit - 1)
        allEvents.push(...events.map(event => JSON.parse(event)))
      }
      
      // Sort by timestamp and limit
      return allEvents
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, limit)
    }
  }
}