/**
 * Admin Seeding Script
 * Creates the first superadmin account for the platform
 */

import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

async function createFirstAdmin() {
  console.log('🔐 Creating first superadmin account...')

  try {
    // Check if any admin exists
    const existingAdmin = await db.admin.findFirst()
    
    if (existingAdmin) {
      console.log('❌ Admin account already exists!')
      console.log(`Existing admin: ${existingAdmin.email}`)
      return
    }

    // Create superadmin
    const email = process.env.ADMIN_EMAIL || 'admin@possip.com'
    const password = process.env.ADMIN_PASSWORD || 'SuperAdmin123!'
    const name = process.env.ADMIN_NAME || 'Super Administrator'

    const hashedPassword = await bcrypt.hash(password, 12)

    const admin = await db.admin.create({
      data: {
        email,
        password: hashedPassword,
        name,
        department: 'System',
        permissions: ['*'], // Super admin with all permissions
      },
    })

    console.log('✅ Superadmin created successfully!')
    console.log('')
    console.log('📋 Admin Details:')
    console.log(`   ID: ${admin.id}`)
    console.log(`   Email: ${admin.email}`)
    console.log(`   Name: ${admin.name}`)
    console.log(`   Department: ${admin.department}`)
    console.log(`   Permissions: All (*)`)
    console.log('')
    console.log('🔑 Login Credentials:')
    console.log(`   Email: ${email}`)
    console.log(`   Password: ${password}`)
    console.log('')
    console.log('🌐 Admin Portal URL:')
    console.log('   http://localhost:3000/admin/login')
    console.log('')
    console.log('⚠️  IMPORTANT: Change the default password after first login!')

  } catch (error) {
    console.error('❌ Failed to create admin:', error)
    process.exit(1)
  } finally {
    await db.$disconnect()
  }
}

// Run if called directly
if (require.main === module) {
  createFirstAdmin()
}

export default createFirstAdmin