import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Starting database seeding...')

  // Create subscription plans
  const starterPlan = await prisma.plan.upsert({
    where: { name: 'Starter' },
    update: {},
    create: {
      name: 'Starter',
      description: 'Perfect for small businesses just starting out',
      price: 150000,
      yearlyPrice: 1500000,
      maxTenants: 1,
      maxStaffPerTenant: 3,
      features: ['pos', 'basic_reports', 'customer_support'],
    },
  })

  const businessPlan = await prisma.plan.upsert({
    where: { name: 'Business' },
    update: {},
    create: {
      name: 'Business',
      description: 'Great for growing businesses with multiple locations',
      price: 400000,
      yearlyPrice: 4000000,
      maxTenants: 3,
      maxStaffPerTenant: 10,
      features: ['pos', 'advanced_reports', 'inventory', 'multi_location', 'priority_support'],
    },
  })

  const enterprisePlan = await prisma.plan.upsert({
    where: { name: 'Enterprise' },
    update: {},
    create: {
      name: 'Enterprise',
      description: 'For large enterprises with advanced needs',
      price: 1000000,
      yearlyPrice: 10000000,
      maxTenants: 10,
      maxStaffPerTenant: null, // unlimited
      features: ['pos', 'advanced_reports', 'inventory', 'api_access', 'integrations', 'dedicated_support'],
    },
  })

  // Create demo user with trial subscription
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@possip.id' },
    update: {},
    create: {
      email: 'demo@possip.id',
      password: '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password: demo123
      name: 'Demo User',
      planId: starterPlan.id,
      subscriptionStatus: 'TRIAL',
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days from now
    },
  })

  // Create demo tenant
  const demoTenant = await prisma.tenant.upsert({
    where: { slug: 'demo-store' },
    update: {},
    create: {
      name: 'Demo Coffee Shop',
      slug: 'demo-store',
      email: 'demo-store@possip.id',
      phone: '+6281234567890',
      address: 'Jl. Demo No. 123, Jakarta',
      ownerId: demoUser.id,
      settings: {
        timezone: 'Asia/Jakarta',
        currency: 'IDR',
        taxRate: 0.1,
      },
    },
  })

  // Create demo staff
  const demoStaff = await prisma.staff.create({
    data: {
      name: 'Jane Cashier',
      pin: '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // pin: 1234
      role: 'CASHIER',
      tenantId: demoTenant.id,
    },
  })

  // Create demo categories
  const beverageCategory = await prisma.category.create({
    data: {
      name: 'Beverages',
      tenantId: demoTenant.id,
    },
  })

  const foodCategory = await prisma.category.create({
    data: {
      name: 'Food',
      tenantId: demoTenant.id,
    },
  })

  // Create demo products
  const products = await prisma.product.createMany({
    data: [
      {
        name: 'Espresso',
        sku: 'ESP001',
        price: 15000,
        cost: 5000,
        stock: 100,
        minStock: 10,
        categoryId: beverageCategory.id,
        tenantId: demoTenant.id,
      },
      {
        name: 'Coffee Latte',
        sku: 'LAT001',
        price: 25000,
        cost: 8000,
        stock: 100,
        minStock: 10,
        categoryId: beverageCategory.id,
        tenantId: demoTenant.id,
      },
      {
        name: 'Cappuccino',
        sku: 'CAP001',
        price: 22000,
        cost: 7000,
        stock: 100,
        minStock: 10,
        categoryId: beverageCategory.id,
        tenantId: demoTenant.id,
      },
      {
        name: 'Croissant',
        sku: 'CRO001',
        price: 18000,
        cost: 6000,
        stock: 50,
        minStock: 5,
        categoryId: foodCategory.id,
        tenantId: demoTenant.id,
      },
      {
        name: 'Sandwich',
        sku: 'SAN001',
        price: 35000,
        cost: 15000,
        stock: 30,
        minStock: 5,
        categoryId: foodCategory.id,
        tenantId: demoTenant.id,
      },
    ],
  })

  console.log('✅ Database seeding completed!')
  console.log(`📊 Created ${await prisma.plan.count()} plans`)
  console.log(`👤 Created ${await prisma.user.count()} users`)
  console.log(`🏪 Created ${await prisma.tenant.count()} tenants`)
  console.log(`👥 Created ${await prisma.staff.count()} staff`)
  console.log(`📦 Created ${await prisma.product.count()} products`)
  
  console.log('\n🔑 Demo credentials:')
  console.log('Email: demo@possip.id')
  console.log('Password: demo123')
  console.log('Staff PIN: 1234')
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })