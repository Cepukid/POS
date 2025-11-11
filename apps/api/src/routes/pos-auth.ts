import { Hono } from 'hono'
import { z } from 'zod'
import { db } from '../lib/db'
import { requireAuth, requireOwner } from '../middleware/auth'
import { requireActiveSubscription } from '../middleware/subscription'
import { generateToken } from '../lib/auth'

const app = new Hono()

// Schema validations
const staffPinSchema = z.object({
  staffId: z.string(),
  pin: z.string().min(4).max(6, 'PIN maksimal 6 digit'),
})

const startShiftSchema = z.object({
  staffId: z.string(),
  pin: z.string(),
  tenantId: z.string(),
})

/**
 * Get available tenants for owner after login
 * GET /pos-auth/tenants
 */
app.get('/tenants', requireAuth, requireOwner, async (c) => {
  try {
    const auth = c.get('auth')
    const userId = auth.userId
    
    // Get all tenants owned by this user
    const tenants = await db.tenant.findMany({
      where: { ownerId: userId },
      select: {
        id: true,
        name: true,
        slug: true,
        isActive: true,
        address: true,
        phone: true,
        _count: {
          select: {
            staff: {
              where: { isActive: true }
            },
            products: {
              where: { isActive: true }
            }
          }
        }
      },
      orderBy: { name: 'asc' }
    })
    
    return c.json({
      success: true,
      data: { tenants }
    })
    
  } catch (error) {
    console.error('Error fetching tenants:', error)
    return c.json({ 
      success: false, 
      error: 'Failed to fetch tenants' 
    }, 500)
  }
})

/**
 * Get available staff for selected tenant
 * GET /pos-auth/staff/:tenantId
 */
app.get('/staff/:tenantId', requireAuth, requireOwner, async (c) => {
  try {
    const auth = c.get('auth')
    const userId = auth.userId
    const tenantId = c.req.param('tenantId')
    
    // Verify tenant ownership
    const tenant = await db.tenant.findFirst({
      where: {
        id: tenantId,
        ownerId: userId
      }
    })
    
    if (!tenant) {
      return c.json({
        success: false,
        error: 'Tenant not found or access denied'
      }, 404)
    }
    
    // Get active staff for this tenant
    const staff = await db.staff.findMany({
      where: {
        tenantId,
        isActive: true
      },
      select: {
        id: true,
        name: true,
        role: true,
        createdAt: true,
        isActive: true,
        // Don't expose PIN in response
      },
      orderBy: { name: 'asc' }
    })
    
    return c.json({
      success: true,
      data: { 
        tenant: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug
        },
        staff 
      }
    })
    
  } catch (error) {
    console.error('Error fetching staff:', error)
    return c.json({ 
      success: false, 
      error: 'Failed to fetch staff' 
    }, 500)
  }
})

/**
 * Verify staff PIN
 * POST /pos-auth/verify-pin
 */
app.post('/verify-pin', requireAuth, requireOwner, async (c) => {
  try {
    const auth = c.get('auth')
    const userId = auth.userId
    const body = await c.req.json()
    const { staffId, pin } = staffPinSchema.parse(body)
    
    // Find staff with PIN verification
    const staff = await db.staff.findFirst({
      where: {
        id: staffId,
        pin: pin,
        isActive: true,
        tenant: {
          ownerId: userId
        }
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            slug: true
          }
        }
      }
    })
    
    if (!staff) {
      return c.json({
        success: false,
        error: 'PIN salah atau staff tidak ditemukan'
      }, 401)
    }
    
    // Generate staff token for POS transactions
    const staffToken = generateToken({
      userId: staff.id,
      email: `staff-${staff.id}@pos.local`,
      type: 'staff',
      tenantId: staff.tenant.id,
      staffId: staff.id
    })

    return c.json({
      success: true,
      data: {
        staff: {
          id: staff.id,
          name: staff.name,
          role: staff.role,
          tenant: staff.tenant
        },
        token: staffToken
      }
    })
    
  } catch (error) {
    console.error('Error verifying PIN:', error)
    return c.json({ 
      success: false, 
      error: 'Failed to verify PIN' 
    }, 500)
  }
})

/**
 * Start POS shift
 * POST /pos-auth/start-shift
 */
app.post('/start-shift', requireAuth, requireOwner, async (c) => {
  try {
    const auth = c.get('auth')
    const userId = auth.userId
    const body = await c.req.json()
    const { staffId, pin, tenantId } = startShiftSchema.parse(body)
    
    // Verify staff PIN and ownership
    const staff = await db.staff.findFirst({
      where: {
        id: staffId,
        pin: pin,
        isActive: true,
        tenantId: tenantId,
        tenant: {
          ownerId: userId
        }
      },
      include: {
        tenant: true
      }
    })
    
    if (!staff) {
      return c.json({
        success: false,
        error: 'PIN salah atau akses ditolak'
      }, 401)
    }
    
    // Check if staff already has an active shift
    const existingShift = await db.shift.findFirst({
      where: {
        staffId: staffId,
        clockOut: null // Active shift has no clock out time
      }
    })
    
    let shift
    
    if (existingShift) {
      // Use existing active shift
      shift = existingShift
    } else {
      // Create new shift
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      
      shift = await db.shift.create({
        data: {
          staffId: staffId,
          tenantId: tenantId,
          clockIn: new Date(),
          shiftDate: today,
          notes: 'POS Shift Started'
        }
      })
    }
    
    // Create POS session
    const posSession = await db.posSession.create({
      data: {
        staffId: staffId,
        shiftId: shift.id,
        deviceId: c.req.header('user-agent') || 'Unknown Device',
        loginAt: new Date(),
        isActive: true,
        lastActivity: new Date()
      }
    })
    
    // Generate staff token for POS transactions
    const staffToken = generateToken({
      userId: staff.id,
      email: `staff-${staff.id}@pos.local`,
      type: 'staff',
      tenantId: staff.tenant.id,
      staffId: staff.id
    })

    return c.json({
      success: true,
      data: {
        session: {
          id: posSession.id,
          shiftId: shift.id,
          startTime: posSession.loginAt,
        },
        staff: {
          id: staff.id,
          name: staff.name,
          role: staff.role,
        },
        tenant: {
          id: staff.tenant.id,
          name: staff.tenant.name,
          slug: staff.tenant.slug,
        },
        shift: {
          id: shift.id,
          clockIn: shift.clockIn,
          shiftDate: shift.shiftDate,
        },
        token: staffToken
      }
    })
    
  } catch (error) {
    console.error('Error starting shift:', error)
    return c.json({ 
      success: false, 
      error: 'Failed to start shift' 
    }, 500)
  }
})

/**
 * End POS session
 * POST /pos-auth/end-session/:sessionId
 */
app.post('/end-session/:sessionId', requireAuth, requireOwner, async (c) => {
  try {
    const auth = c.get('auth')
    const userId = auth.userId
    const sessionId = c.req.param('sessionId')
    
    // Find and verify POS session
    const posSession = await db.posSession.findFirst({
      where: {
        id: sessionId,
        logoutAt: null, // Active session
        staff: {
          tenant: {
            ownerId: userId
          }
        }
      }
    })
    
    if (!posSession) {
      return c.json({
        success: false,
        error: 'Session not found or already ended'
      }, 404)
    }
    
    // End POS session
    const updatedSession = await db.posSession.update({
      where: { id: sessionId },
      data: {
        logoutAt: new Date(),
        isActive: false
      }
    })
    
    return c.json({
      success: true,
      data: {
        session: {
          id: updatedSession.id,
          endTime: updatedSession.logoutAt,
        }
      }
    })
    
  } catch (error) {
    console.error('Error ending session:', error)
    return c.json({ 
      success: false, 
      error: 'Failed to end session' 
    }, 500)
  }
})

/**
 * Get current active POS session
 * GET /pos-auth/current-session
 */
app.get('/current-session', requireAuth, requireOwner, async (c) => {
  try {
    const auth = c.get('auth')
    const userId = auth.userId
    
    // Find active POS session for this owner
    const posSession = await db.posSession.findFirst({
      where: {
        logoutAt: null, // Active session
        staff: {
          tenant: {
            ownerId: userId
          }
        }
      },
      include: {
        staff: {
          include: {
            tenant: true
          }
        },
        shift: true
      },
      orderBy: {
        loginAt: 'desc'
      }
    })
    
    if (!posSession) {
      return c.json({
        success: true,
        data: { session: null }
      })
    }
    
    return c.json({
      success: true,
      data: {
        session: {
          id: posSession.id,
          startTime: posSession.loginAt,
          staff: {
            id: posSession.staff.id,
            name: posSession.staff.name,
            role: posSession.staff.role,
          },
          tenant: {
            id: posSession.staff.tenant.id,
            name: posSession.staff.tenant.name,
            slug: posSession.staff.tenant.slug,
          },
          shift: {
            id: posSession.shift.id,
            clockIn: posSession.shift.clockIn,
            shiftDate: posSession.shift.shiftDate,
          }
        }
      }
    })
    
  } catch (error) {
    console.error('Error getting current session:', error)
    return c.json({ 
      success: false, 
      error: 'Failed to get current session' 
    }, 500)
  }
})

export default app