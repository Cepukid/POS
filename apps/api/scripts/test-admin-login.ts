import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

async function testAdminLogin() {
  try {
    console.log('🧪 Testing admin login...')
    
    const email = 'admin@possip.com'
    const password = 'SuperAdmin123!'
    
    // Find admin by email
    const admin = await db.admin.findUnique({
      where: { email }
    })
    
    if (!admin) {
      console.log('❌ Admin not found!')
      return
    }
    
    console.log(`✅ Admin found: ${admin.name}`)
    
    // Test password
    const isPasswordValid = await bcrypt.compare(password, admin.password)
    
    if (isPasswordValid) {
      console.log('✅ Password is correct!')
      console.log('\n🎉 Admin login test successful!')
      console.log('\n📋 You can now login with:')
      console.log(`   Email: ${email}`)
      console.log(`   Password: ${password}`)
      console.log(`   URL: http://localhost:3000/admin/login`)
    } else {
      console.log('❌ Password is incorrect!')
    }
    
  } catch (error) {
    console.error('❌ Test failed:', error)
  } finally {
    await db.$disconnect()
  }
}

testAdminLogin()