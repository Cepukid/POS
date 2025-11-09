import { Hono } from 'hono'
import { db } from '../lib/db'
import { checkRedisHealth } from '../lib/redis'

const health = new Hono()

// Basic health check
health.get('/', async (c) => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'pos-sip-api',
    version: process.env.npm_package_version || '1.0.0',
    uptime: process.uptime(),
  })
})

// Detailed health check with dependencies
health.get('/detailed', async (c) => {
  const startTime = Date.now()
  
  try {
    // Check database connectivity
    const dbHealth = await checkDatabaseHealth()
    
    // Check Redis connectivity
    const redisHealth = await checkRedisHealth()
    
    // Check system resources
    const systemHealth = checkSystemHealth()
    
    const totalTime = Date.now() - startTime
    
    const overallStatus = 
      dbHealth.status === 'healthy' && 
      redisHealth.status === 'healthy' && 
      systemHealth.status === 'healthy' 
        ? 'healthy' 
        : 'degraded'
    
    return c.json({
      status: overallStatus,
      timestamp: new Date().toISOString(),
      service: 'pos-sip-api',
      version: process.env.npm_package_version || '1.0.0',
      uptime: process.uptime(),
      responseTime: totalTime,
      dependencies: {
        database: dbHealth,
        redis: redisHealth,
        system: systemHealth,
      }
    })
  } catch (error) {
    return c.json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'pos-sip-api',
      error: error instanceof Error ? error.message : 'Unknown error',
      uptime: process.uptime(),
    }, 503)
  }
})

// Readiness check (for Kubernetes/Docker health checks)
health.get('/ready', async (c) => {
  try {
    // Check if all critical services are ready
    const dbCheck = await checkDatabaseHealth()
    const redisCheck = await checkRedisHealth()
    
    if (dbCheck.status === 'healthy' && redisCheck.status === 'healthy') {
      return c.json({
        status: 'ready',
        timestamp: new Date().toISOString()
      })
    } else {
      return c.json({
        status: 'not_ready',
        timestamp: new Date().toISOString(),
        issues: {
          database: dbCheck.status !== 'healthy' ? dbCheck.error : undefined,
          redis: redisCheck.status !== 'healthy' ? redisCheck.error : undefined,
        }
      }, 503)
    }
  } catch (error) {
    return c.json({
      status: 'not_ready',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error'
    }, 503)
  }
})

// Liveness check (basic service alive check)
health.get('/live', async (c) => {
  return c.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    pid: process.pid,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  })
})

// Database health check
async function checkDatabaseHealth(): Promise<{ status: string; latency?: number; error?: string }> {
  try {
    const start = Date.now()
    
    // Simple query to check database connectivity
    await db.$queryRaw`SELECT 1`
    
    const latency = Date.now() - start
    
    return {
      status: 'healthy',
      latency
    }
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown database error'
    }
  }
}

// System health check
function checkSystemHealth(): { status: string; memory: any; cpu?: any; disk?: any } {
  try {
    const memoryUsage = process.memoryUsage()
    
    // Calculate memory usage percentage (assuming container has reasonable limits)
    const totalHeapMB = memoryUsage.heapTotal / 1024 / 1024
    const usedHeapMB = memoryUsage.heapUsed / 1024 / 1024
    const memoryUsagePercent = (usedHeapMB / totalHeapMB) * 100
    
    const status = memoryUsagePercent < 85 ? 'healthy' : 'degraded'
    
    return {
      status,
      memory: {
        rss: Math.round(memoryUsage.rss / 1024 / 1024), // MB
        heapTotal: Math.round(totalHeapMB), // MB
        heapUsed: Math.round(usedHeapMB), // MB
        external: Math.round(memoryUsage.external / 1024 / 1024), // MB
        arrayBuffers: Math.round(memoryUsage.arrayBuffers / 1024 / 1024), // MB
        usagePercent: Math.round(memoryUsagePercent * 100) / 100
      }
    }
  } catch (error) {
    return {
      status: 'unknown',
      memory: null
    }
  }
}

// Performance metrics endpoint
health.get('/metrics', async (c) => {
  try {
    const [dbHealth, redisHealth] = await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth()
    ])
    
    const systemHealth = checkSystemHealth()
    
    // Get some basic database metrics
    const [userCount, tenantCount, orderCount] = await Promise.all([
      db.user.count().catch(() => 0),
      db.tenant.count().catch(() => 0),
      db.order.count().catch(() => 0),
    ])
    
    return c.json({
      timestamp: new Date().toISOString(),
      service: {
        name: 'pos-sip-api',
        version: process.env.npm_package_version || '1.0.0',
        uptime: process.uptime(),
        pid: process.pid,
      },
      performance: {
        database: {
          status: dbHealth.status,
          latency: dbHealth.latency,
          connections: 'N/A', // Would need pool metrics
        },
        redis: {
          status: redisHealth.status,
          latency: redisHealth.latency,
        },
        memory: systemHealth.memory,
      },
      business: {
        users: userCount,
        tenants: tenantCount,
        orders: orderCount,
      }
    })
  } catch (error) {
    return c.json({
      error: 'Failed to collect metrics',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, 500)
  }
})

export default health