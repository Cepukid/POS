import { serve } from '@hono/node-server'
import { Hono } from 'hono'

const app = new Hono()

app.get('/', (c) => {
  return c.json({ message: 'Hello POS SIP API!' })
})

const port = 3001

console.log(`Server is running on port ${port}`)

serve({
  fetch: app.fetch,
  port
})