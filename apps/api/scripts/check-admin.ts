import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

async function checkAdmin() {
  try {
    console.log('🔍 Checking admin table...')
    
    // Get all admins
    const admins = await db.admin.findMany()
    
    console.log(`📊 Found ${admins.length} admin(s) in database:`)
    
    admins.forEach((admin, index) => {
      console.log(`\n${index + 1}. Admin Details:`)
      console.log(`   ID: ${admin.id}`)
      console.log(`   Email: ${admin.email}`)
      console.log(`   Name: ${admin.name}`)
      console.log(`   Department: ${admin.department || 'N/A'}`)
      console.log(`   Permissions: ${JSON.stringify(admin.permissions)}`)
      console.log(`   Active: ${admin.isActive}`)
      console.log(`   Last Login: ${admin.lastLogin || 'Never'}`)
      console.log(`   Login Count: ${admin.loginCount}`)
      console.log(`   Created: ${admin.createdAt}`)
    })
    
    if (admins.length === 0) {
      console.log('\n❌ No admin accounts found!')
      console.log('💡 Run: bun run scripts/seed-admin.ts')
    }
    
  } catch (error) {
    console.error('❌ Error checking admin table:', error)
  } finally {
    await db.$disconnect()
  }
}

checkAdmin()