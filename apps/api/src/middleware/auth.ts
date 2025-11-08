import { Context, Next } from 'hono'
import { verifyToken, getUserById, getStaffById } from '../lib/auth'

export async function requireAuth(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization')
  
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  const token = authHeader.substring(7)

  try {
    const payload = verifyToken(token)
    
    if (payload.type === 'user') {
      const user = await getUserById(payload.userId)
      if (!user || !user.isActive) {
        return c.json({ error: 'User not found or inactive' }, 401)
      }
      c.set('user', user)
      c.set('auth', payload)
    } else if (payload.type === 'staff') {
      const staff = await getStaffById(payload.staffId!)
      if (!staff || !staff.isActive) {
        return c.json({ error: 'Staff not found or inactive' }, 401)
      }
      c.set('staff', staff)
      c.set('auth', payload)
    }

    await next()
  } catch (error) {
    return c.json({ error: 'Invalid token' }, 401)
  }
}

export async function requireOwner(c: Context, next: Next) {
  const auth = c.get('auth')
  
  if (!auth || auth.type !== 'user') {
    return c.json({ error: 'Owner access required' }, 403)
  }

  await next()
}

export async function requireStaff(c: Context, next: Next) {
  const auth = c.get('auth')
  
  if (!auth || auth.type !== 'staff') {
    return c.json({ error: 'Staff access required' }, 403)
  }

  await next()
}