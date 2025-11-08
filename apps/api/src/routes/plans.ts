import { Hono } from 'hono'
import { db } from '../lib/db'

const plans = new Hono()

// Get all active plans
plans.get('/', async (c) => {
  try {
    const activePlans = await db.plan.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        price: 'asc',
      },
    })

    return c.json({
      success: true,
      data: activePlans,
    })
  } catch (error) {
    console.error('Get plans error:', error)
    return c.json({ error: 'Failed to fetch plans' }, 500)
  }
})

// Get specific plan by ID
plans.get('/:id', async (c) => {
  const planId = c.req.param('id')

  try {
    const plan = await db.plan.findUnique({
      where: {
        id: planId,
        isActive: true,
      },
    })

    if (!plan) {
      return c.json({ error: 'Plan not found' }, 404)
    }

    return c.json({
      success: true,
      data: plan,
    })
  } catch (error) {
    console.error('Get plan error:', error)
    return c.json({ error: 'Failed to fetch plan' }, 500)
  }
})

export default plans