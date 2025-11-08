import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowRight, CheckCircle, Store, Users, BarChart3 } from 'lucide-react'
import Link from 'next/link'
import { formatRupiah } from '@/lib/utils'

const plans = [
  {
    name: 'Starter',
    price: 150000,
    description: 'Perfect untuk bisnis kecil yang baru memulai',
    maxTenants: 1,
    maxStaff: 3,
    features: ['POS System', 'Laporan Dasar', 'Customer Support']
  },
  {
    name: 'Business',
    price: 400000,
    description: 'Ideal untuk bisnis yang berkembang dengan banyak lokasi',
    maxTenants: 3,
    maxStaff: 10,
    features: ['POS System', 'Laporan Advanced', 'Inventory Management', 'Multi Location', 'Priority Support'],
    popular: true
  },
  {
    name: 'Enterprise',
    price: 1000000,
    description: 'Untuk enterprise dengan kebutuhan advanced',
    maxTenants: 10,
    maxStaff: null,
    features: ['Semua Fitur Business', 'API Access', 'Integrasi Custom', 'Dedicated Support']
  }
]

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="container mx-auto px-4 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Store className="h-8 w-8 text-blue-600" />
            <span className="text-2xl font-bold text-gray-900">POS SIP</span>
          </div>
          <div className="flex items-center space-x-4">
            <Link href="/login">
              <Button variant="ghost">Masuk</Button>
            </Link>
            <Link href="/register">
              <Button>Daftar Gratis</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-16 text-center">
        <h1 className="text-5xl font-bold text-gray-900 mb-6">
          Sistem POS Modern untuk <span className="text-blue-600">Bisnis Indonesia</span>
        </h1>
        <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
          Kelola toko, staff, dan penjualan dengan mudah. Sistem POS lengkap dengan subscription fleksibel,
          perfect untuk UMKM hingga enterprise.
        </p>
        <div className="flex items-center justify-center space-x-4">
          <Link href="/register">
            <Button size="lg" className="text-lg px-8">
              Mulai Gratis 14 Hari
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
          <Link href="/demo">
            <Button variant="outline" size="lg" className="text-lg px-8">
              Lihat Demo
            </Button>
          </Link>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
          Mengapa Memilih POS SIP?
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          <Card>
            <CardHeader>
              <Store className="h-12 w-12 text-blue-600 mb-4" />
              <CardTitle>Multi-Tenant</CardTitle>
              <CardDescription>
                Kelola beberapa toko dengan satu akun. Perfect untuk franchise atau multi-location business.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <Users className="h-12 w-12 text-blue-600 mb-4" />
              <CardTitle>PIN Staff System</CardTitle>
              <CardDescription>
                Staff login cepat dengan PIN. Auto clock-in/out dan tracking shift untuk attendance yang akurat.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <BarChart3 className="h-12 w-12 text-blue-600 mb-4" />
              <CardTitle>Analytics & Reports</CardTitle>
              <CardDescription>
                Dashboard insights real-time, laporan penjualan, dan analytics mendalam untuk business growth.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="container mx-auto px-4 py-16">
        <h2 className="text-3xl font-bold text-center text-gray-900 mb-12">
          Pilih Paket yang Sesuai
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          {plans.map((plan) => (
            <Card key={plan.name} className={`relative ${plan.popular ? 'border-blue-500 border-2' : ''}`}>
              {plan.popular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <span className="bg-blue-500 text-white px-4 py-1 rounded-full text-sm font-medium">
                    Paling Populer
                  </span>
                </div>
              )}
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <div className="text-3xl font-bold text-blue-600">
                  {formatRupiah(plan.price)}
                  <span className="text-base font-normal text-gray-600">/bulan</span>
                </div>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 mb-6">
                  <div className="text-sm text-gray-600">
                    <strong>Max {plan.maxTenants} toko</strong>
                  </div>
                  <div className="text-sm text-gray-600">
                    <strong>Max {plan.maxStaff || 'Unlimited'} staff per toko</strong>
                  </div>
                </div>
                <ul className="space-y-2 mb-6">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-center">
                      <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/register" className="block">
                  <Button 
                    className="w-full" 
                    variant={plan.popular ? 'default' : 'outline'}
                  >
                    Pilih Paket
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="container mx-auto px-4 text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <Store className="h-6 w-6" />
            <span className="text-xl font-bold">POS SIP</span>
          </div>
          <p className="text-gray-400">
            Sistem Point of Sale modern untuk bisnis Indonesia
          </p>
        </div>
      </footer>
    </div>
  )
}