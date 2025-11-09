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
import { initializeBuckets } from './lib/storage'

const app = new Hono()

// Middleware
app.use('*', logger())
app.use('*', prettyJSON())
app.use('*', cors({
  origin: ['http://localhost:3000', 'http://localhost:3001'],
  credentials: true
}))

// Health check
app.get('/health', (c) => {
  return c.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'pos-sip-api'
  })
})

// API Routes
app.route('/api/auth', authRoutes)
app.route('/api/tenants', tenantsRoutes)
app.route('/api/plans', plansRoutes)
app.route('/api/staff', staffRoutes)
app.route('/api/files', filesRoutes)
app.route('/api/categories', categoriesRoutes)
app.route('/api/products', productsRoutes)
app.route('/api/stock', stockRoutes)
app.route('/api/orders', ordersRoutes)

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

// Initialize MinIO buckets on startup
initializeBuckets()

console.log(`🚀 POS SIP API running on port ${port}`)

serve({
  fetch: app.fetch,
  port
})