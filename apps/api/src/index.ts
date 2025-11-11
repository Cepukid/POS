import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { prettyJSON } from 'hono/pretty-json'

import authRoutes from './routes/auth'
import tenantsRoutes from './routes/tenants'
import plansRoutes from './routes/plans'
import staffRoutes from './routes/staff'
import filesRoutes from './routes/files'
import categoriesRoutes from './routes/categories'
import productsRoutes from './routes/products'
import stockRoutes from './routes/stock'
import ordersRoutes from './routes/orders'
import shiftsRoutes from './routes/shifts'
import posRoutes from './routes/pos'
import posSyncRoutes from './routes/pos-sync'
import posAuthRoutes from './routes/pos-auth'
import adminAuthRoutes from './routes/admin-auth'
import adminUsersRoutes from './routes/admin-users'
import adminTenants from './routes/admin-tenants'
import adminPlans from './routes/admin-plans'
import adminAnalytics from './routes/admin-analytics'
import adminManagement from './routes/admin-management'
import adminSystem from './routes/admin-system'
import subscriptionRoutes from './routes/subscription'
import healthRoutes from './routes/health'
import { initializeBuckets } from './lib/storage'
import { initializeRedis, closeRedisConnections } from './lib/redis'
import { generalRateLimit } from './middleware/rate-limiter'

const app = new Hono()

// Middleware
app.use('*', logger())
app.use('*', prettyJSON())
app.use('*', generalRateLimit)
// CORS configuration from environment variables
const allowedOrigins = process.env.CORS_ORIGINS 
  ? process.env.CORS_ORIGINS.split(',').map(origin => origin.trim())
  : ['http://localhost:3000', 'http://localhost:3001'] // Default fallback

app.use('*', cors({
  origin: allowedOrigins,
  credentials: true,
}))

// Health check routes
app.route('/health', healthRoutes)

// Business API Routes
app.route('/api/auth', authRoutes)
app.route('/api/tenants', tenantsRoutes)
app.route('/api/plans', plansRoutes)
app.route('/api/staff', staffRoutes)
app.route('/api/files', filesRoutes)
app.route('/api/categories', categoriesRoutes)
app.route('/api/products', productsRoutes)
app.route('/api/stock', stockRoutes)
app.route('/api/orders', ordersRoutes)
app.route('/api/shifts', shiftsRoutes)
app.route('/api/subscription', subscriptionRoutes)

// POS API Routes (Mobile App)
app.route('/api/pos', posRoutes)
app.route('/api/pos-sync', posSyncRoutes)
app.route('/api/pos-auth', posAuthRoutes)

// Admin API Routes
app.route('/api/admin/auth', adminAuthRoutes)
app.route('/api/admin/users', adminUsersRoutes)
app.route('/api/admin/tenants', adminTenants)
app.route('/api/admin/plans', adminPlans)
app.route('/api/admin/analytics', adminAnalytics)
app.route('/api/admin/admins', adminManagement)
app.route('/api/admin/system', adminSystem)

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not Found', path: c.req.path }, 404)
})

// Error handler
app.onError((err, c) => {
  console.error('API Error:', err)
  return c.json({ 
    error: 'Internal Server Error',
    message: err.message 
  }, 500)
})

const port = parseInt(process.env.PORT || '3001')

// Initialize services on startup
async function initializeServices() {
  try {
    console.log('🔄 Initializing services...')
    
    // Initialize Redis first
    const redisInitialized = await initializeRedis()
    if (!redisInitialized) {
      console.warn('⚠️  Redis initialization failed - continuing without Redis')
    }
    
    // Initialize MinIO buckets
    await initializeBuckets()
    
    console.log('✅ All services initialized successfully')
  } catch (error) {
    console.error('❌ Service initialization failed:', error)
    process.exit(1)
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('🔄 Shutting down gracefully...')
  await closeRedisConnections()
  process.exit(0)
})

process.on('SIGTERM', async () => {
  console.log('🔄 Shutting down gracefully...')
  await closeRedisConnections()
  process.exit(0)
})

// Start server
initializeServices().then(() => {
  console.log(`🚀 POS SIP API running on port ${port}`)
  
  serve({
    fetch: app.fetch,
    port
  })
})