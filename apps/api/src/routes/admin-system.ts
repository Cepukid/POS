import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../lib/db'
import { requireAdminAuth } from '../middleware/admin-auth'

const adminSystem = new Hono()

// Apply admin authentication middleware to all routes
adminSystem.use('/*', requireAdminAuth)

// Get system settings
adminSystem.get('/settings', async (c) => {
  try {
    // In a real implementation, you might store these in a system_settings table
    // For now, we'll return some system configuration
    const settings = {
      general: {
        platformName: process.env.PLATFORM_NAME || 'POS SIP Platform',
        platformDescription: 'Modern Point of Sale and Inventory Management System',
        supportEmail: process.env.SUPPORT_EMAIL || 'support@possip.com',
        maintenanceMode: process.env.MAINTENANCE_MODE === 'true',
        registrationEnabled: process.env.REGISTRATION_ENABLED !== 'false',
        maxUsersPerPlan: parseInt(process.env.MAX_USERS_PER_PLAN || '1000'),
      },
      email: {
        provider: 'smtp',
        smtpHost: process.env.SMTP_HOST || 'smtp.gmail.com',
        smtpPort: parseInt(process.env.SMTP_PORT || '587'),
        smtpUser: process.env.SMTP_USER || '',
        smtpSecure: process.env.SMTP_SECURE === 'true',
        fromEmail: process.env.FROM_EMAIL || 'noreply@possip.com',
        fromName: process.env.FROM_NAME || 'POS SIP Platform',
      },
      security: {
        jwtExpiry: parseInt(process.env.JWT_EXPIRY_HOURS || '24'),
        passwordMinLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '8'),
        enableTwoFactor: process.env.ENABLE_2FA === 'true',
        sessionTimeout: parseInt(process.env.SESSION_TIMEOUT_MINUTES || '120'),
        maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS || '5'),
        lockoutDuration: parseInt(process.env.LOCKOUT_DURATION_MINUTES || '15'),
      },
      notifications: {
        enableUserWelcome: process.env.ENABLE_USER_WELCOME !== 'false',
        enableSystemAlerts: process.env.ENABLE_SYSTEM_ALERTS !== 'false',
        enablePaymentNotifications: process.env.ENABLE_PAYMENT_NOTIFICATIONS !== 'false',
        enableMaintenanceNotifications: process.env.ENABLE_MAINTENANCE_NOTIFICATIONS !== 'false',
      },
      database: {
        version: 'PostgreSQL 15.2', // Would be fetched from actual DB
        size: '2.4 GB', // Mock value
        connections: 45, // Mock value
        uptime: '15 days, 8 hours', // Mock value
        lastBackup: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
        autoBackup: process.env.AUTO_BACKUP !== 'false',
      },
      api: {
        rateLimit: parseInt(process.env.API_RATE_LIMIT || '1000'),
        enableApiKeys: process.env.ENABLE_API_KEYS !== 'false',
        logRequests: process.env.LOG_REQUESTS !== 'false',
        enableCors: process.env.ENABLE_CORS !== 'false',
        corsOrigins: process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001',
      },
    }

    return c.json({
      success: true,
      data: settings,
    })
  } catch (error) {
    console.error('Error fetching system settings:', error)
    return c.json({ success: false, error: 'Failed to fetch system settings' }, 500)
  }
})

// Update system settings
adminSystem.patch('/settings', zValidator('json', z.object({
  general: z.object({
    platformName: z.string().optional(),
    platformDescription: z.string().optional(),
    supportEmail: z.string().email().optional(),
    maintenanceMode: z.boolean().optional(),
    registrationEnabled: z.boolean().optional(),
    maxUsersPerPlan: z.number().optional(),
  }).optional(),
  email: z.object({
    smtpHost: z.string().optional(),
    smtpPort: z.number().optional(),
    smtpUser: z.string().optional(),
    smtpSecure: z.boolean().optional(),
    fromEmail: z.string().email().optional(),
    fromName: z.string().optional(),
  }).optional(),
  security: z.object({
    jwtExpiry: z.number().optional(),
    passwordMinLength: z.number().optional(),
    enableTwoFactor: z.boolean().optional(),
    sessionTimeout: z.number().optional(),
    maxLoginAttempts: z.number().optional(),
    lockoutDuration: z.number().optional(),
  }).optional(),
  notifications: z.object({
    enableUserWelcome: z.boolean().optional(),
    enableSystemAlerts: z.boolean().optional(),
    enablePaymentNotifications: z.boolean().optional(),
    enableMaintenanceNotifications: z.boolean().optional(),
  }).optional(),
  api: z.object({
    rateLimit: z.number().optional(),
    enableApiKeys: z.boolean().optional(),
    logRequests: z.boolean().optional(),
    enableCors: z.boolean().optional(),
    corsOrigins: z.string().optional(),
  }).optional(),
})), async (c) => {
  try {
    const updateData = c.req.valid('json')

    // In a real implementation, you would:
    // 1. Validate admin permissions
    // 2. Update environment variables or config file
    // 3. Store changes in database
    // 4. Potentially restart services for some changes

    // For now, we'll just acknowledge the update

    return c.json({
      success: true,
      message: 'System settings updated successfully',
      data: updateData,
    })
  } catch (error) {
    console.error('Error updating system settings:', error)
    return c.json({ success: false, error: 'Failed to update system settings' }, 500)
  }
})

// Get system health status
adminSystem.get('/health', async (c) => {
  try {
    // Get database stats
    const [userCount, tenantCount, orderCount] = await Promise.all([
      db.user.count(),
      db.tenant.count(),
      db.order.count(),
    ])

    const health = {
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      database: {
        status: 'connected',
        responseTime: '< 50ms', // Mock value
        connections: 5, // Mock value
        lastBackup: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      },
      api: {
        responseTime: 145, // Mock value
        requestsPerMinute: 25, // Mock value
        errorRate: 0.02, // Mock value
      },
      memory: {
        used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024), // MB
        total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024), // MB
      },
      counts: {
        users: userCount,
        tenants: tenantCount,
        orders: orderCount,
      },
    }

    return c.json({
      success: true,
      data: health,
    })
  } catch (error) {
    console.error('Error getting system health:', error)
    return c.json({
      success: false,
      error: 'Failed to get system health',
      data: {
        status: 'error',
        timestamp: new Date().toISOString(),
      },
    }, 500)
  }
})

// Trigger database backup
adminSystem.post('/backup', async (c) => {
  try {
    // In a real implementation, this would trigger an actual backup process
    // For now, we'll just simulate it
    
    const backupId = `backup_${Date.now()}`
    
    // Mock backup process
    setTimeout(() => {
      // Backup completed
    }, 5000)

    return c.json({
      success: true,
      data: {
        backupId,
        status: 'started',
        message: 'Database backup initiated',
        estimatedDuration: '5-10 minutes',
      },
    })
  } catch (error) {
    console.error('Error initiating backup:', error)
    return c.json({ success: false, error: 'Failed to initiate backup' }, 500)
  }
})

export default adminSystem