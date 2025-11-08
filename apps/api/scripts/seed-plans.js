const { PrismaClient } = require('@prisma/client')

const db = new PrismaClient()

async function main() {
  // Delete existing plans first
  await db.plan.deleteMany()

  // Insert realistic plans
  const plans = [
    {
      name: 'Starter',
      description: 'Paket untuk bisnis kecil dan warung',
      price: 150000,
      yearlyPrice: 1500000, // 10 months price for yearly
      currency: 'IDR',
      billingCycle: 'MONTHLY',
      maxTenants: 1,
      maxStaffPerTenant: 3,
      isPopular: false,
      features: [
        'Kelola 1 toko',
        'Maksimal 3 staff',
        'Dashboard lengkap',
        'Laporan penjualan dasar',
        'Support WhatsApp',
        'Backup harian',
      ],
    },
    {
      name: 'Business',
      description: 'Paket untuk bisnis berkembang',
      price: 400000,
      yearlyPrice: 4000000,
      currency: 'IDR',
      billingCycle: 'MONTHLY',
      maxTenants: 3,
      maxStaffPerTenant: 10,
      isPopular: true,
      features: [
        'Kelola hingga 3 toko',
        'Maksimal 10 staff per toko',
        'Dashboard & analytics',
        'Laporan penjualan lengkap',
        'Export data Excel',
        'Support prioritas',
        'Backup harian',
        'Notifikasi stok rendah',
      ],
    },
    {
      name: 'Enterprise',
      description: 'Paket untuk bisnis besar dan franchise',
      price: 1000000,
      yearlyPrice: 10000000,
      currency: 'IDR',
      billingCycle: 'MONTHLY',
      maxTenants: 10,
      maxStaffPerTenant: null, // unlimited
      isPopular: false,
      features: [
        'Kelola hingga 10 toko',
        'Staff unlimited per toko',
        'Dashboard & analytics lanjutan',
        'Laporan penjualan custom',
        'Export data lengkap',
        'API access',
        'Support dedicated',
        'Backup real-time',
        'Integrasi payment gateway',
        'Customizable receipt',
        'Multi-role management',
      ],
    },
  ]

  for (const plan of plans) {
    await db.plan.create({
      data: {
        ...plan,
        features: plan.features, // Prisma akan otomatis convert array ke JSON
      },
    })
    console.log(`✓ Created plan: ${plan.name}`)
  }

  console.log('🎉 Plans seeding completed!')
}

main()
  .catch((e) => {
    console.error('Error seeding plans:', e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })