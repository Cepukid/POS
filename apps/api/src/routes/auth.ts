import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { db } from '../lib/db'
import { hashPassword, verifyPassword, generateToken, hashPin, verifyPin } from '../lib/auth'
import { requireAuth } from '../middleware/auth'

const auth = new Hono()

// Register schema
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(2),
  planId: z.string().optional(),
  tenantName: z.string().min(2),
  tenantSlug: z.string().min(2),
})

// Login schema
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
})

// POS login schema
const posLoginSchema = z.object({
  tenantSlug: z.string(),
  pin: z.string().min(4).max(6),
  deviceId: z.string().optional(),
})

// Register new owner
auth.post('/register', zValidator('json', registerSchema), async (c) => {
  const { email, password, name, planId, tenantName, tenantSlug } = c.req.valid('json')

  try {
    // Check if user already exists
    const existingUser = await db.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      return c.json({ error: 'User already exists' }, 400)
    }

    // Check if tenant slug is available
    const existingTenant = await db.tenant.findUnique({
      where: { slug: tenantSlug },
    })

    if (existingTenant) {
      return c.json({ error: 'Tenant slug already taken' }, 400)
    }

    // Get plan by name if planId is a name, otherwise by ID
    let selectedPlan = null
    if (planId) {
      // First try to find by name (for frontend compatibility)
      selectedPlan = await db.plan.findUnique({ where: { name: planId } })
      // If not found, try by ID
      if (!selectedPlan) {
        selectedPlan = await db.plan.findUnique({ where: { id: planId } })
      }
    }
    
    // If still no plan, use default Starter plan
    if (!selectedPlan) {
      selectedPlan = await db.plan.findUnique({ where: { name: 'Starter' } })
    }

    if (!selectedPlan) {
      return c.json({ error: 'Plan not found' }, 400)
    }

    // Hash password
    const hashedPassword = await hashPassword(password)

    // Create user with tenant
    const user = await db.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        planId: selectedPlan.id,
        subscriptionStatus: 'TRIAL',
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days
        tenants: {
          create: {
            name: tenantName,
            slug: tenantSlug,
            email: email,
          },
        },
      },
      include: {
        plan: true,
        tenants: true,
      },
    })

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      type: 'user',
    })

    return c.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          plan: user.plan,
          tenants: user.tenants,
        },
        token,
      },
    })
  } catch (error) {
    console.error('Registration error:', error)
    return c.json({ error: 'Registration failed' }, 500)
  }
})

// Owner login
auth.post('/login', zValidator('json', loginSchema), async (c) => {
  const { email, password } = c.req.valid('json')

  try {
    // Find user with plan and tenants
    const user = await db.user.findUnique({
      where: { email },
      include: {
        plan: true,
        tenants: {
          where: { isActive: true },
        },
      },
    })

    if (!user || !user.isActive) {
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, user.password)
    if (!isValidPassword) {
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Generate token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      type: 'user',
    })

    return c.json({
      success: true,
      data: {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          plan: user.plan,
          subscriptionStatus: user.subscriptionStatus,
          tenants: user.tenants,
        },
        token,
      },
    })
  } catch (error) {
    console.error('Login error:', error)
    return c.json({ error: 'Login failed' }, 500)
  }
})

// POS login with PIN
auth.post('/pos-login', zValidator('json', posLoginSchema), async (c) => {
  const { tenantSlug, pin, deviceId } = c.req.valid('json')

  try {
    // Find tenant
    const tenant = await db.tenant.findUnique({
      where: { slug: tenantSlug },
      include: {
        staff: {
          where: { isActive: true },
        },
      },
    })

    if (!tenant || !tenant.isActive) {
      return c.json({ error: 'Tenant not found' }, 404)
    }

    // Find staff by PIN
    let validStaff = null
    for (const staff of tenant.staff) {
      const isValidPin = await verifyPin(pin, staff.pin)
      if (isValidPin) {
        validStaff = staff
        break
      }
    }

    if (!validStaff) {
      return c.json({ error: 'Invalid PIN' }, 401)
    }

    // Check if staff has an active shift today
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    let activeShift = await db.shift.findFirst({
      where: {
        staffId: validStaff.id,
        shiftDate: today,
        clockOut: null,
      },
    })

    // If no active shift, create one (clock-in)
    if (!activeShift) {
      activeShift = await db.shift.create({
        data: {
          staffId: validStaff.id,
          tenantId: tenant.id,
          clockIn: new Date(),
          shiftDate: today,
        },
      })
    }

    // Create or update POS session
    const posSession = await db.posSession.upsert({
      where: {
        staffId: validStaff.id,
      },
      update: {
        loginAt: new Date(),
        isActive: true,
        deviceId,
        lastActivity: new Date(),
      },
      create: {
        staffId: validStaff.id,
        shiftId: activeShift.id,
        deviceId,
      },
    })

    // Generate token
    const token = generateToken({
      userId: validStaff.id,
      email: `${validStaff.id}@pos`,
      type: 'staff',
      tenantId: tenant.id,
      staffId: validStaff.id,
    })

    return c.json({
      success: true,
      data: {
        staff: {
          id: validStaff.id,
          name: validStaff.name,
          role: validStaff.role,
        },
        tenant: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
        },
        shift: {
          id: activeShift.id,
          clockIn: activeShift.clockIn,
          shiftDate: activeShift.shiftDate,
        },
        session: {
          id: posSession.id,
          deviceId: posSession.deviceId,
        },
        token,
      },
    })
  } catch (error) {
    console.error('POS login error:', error)
    return c.json({ error: 'POS login failed' }, 500)
  }
})

// Get current user (protected)
auth.get('/me', requireAuth, async (c) => {
  const auth = c.get('auth')

  if (auth.type === 'user') {
    const user = c.get('user')
    return c.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        planId: user.planId,
        plan: user.plan,
        subscriptionStatus: user.subscriptionStatus,
        subscriptionEndsAt: user.subscriptionEndsAt,
        trialEndsAt: user.trialEndsAt,
        tenants: user.tenants,
      },
    })
  } else {
    const staff = c.get('staff')
    return c.json({
      success: true,
      data: {
        staff: {
          id: staff.id,
          name: staff.name,
          role: staff.role,
          tenant: staff.tenant,
        },
      },
    })
  }
})

export default auth