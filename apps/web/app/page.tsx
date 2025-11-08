'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowRight, CheckCircle, Store, Users, BarChart3 } from 'lucide-react'
import Link from 'next/link'
import { formatRupiah } from '@/lib/utils'
import { plansAPI } from '@/lib/api'

interface Plan {
  id: string
  name: string
  price: number
  description?: string
  maxTenants?: number
  maxStaffPerTenant?: number
  features: string[]
}

export default function Home() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [plansLoading, setPlansLoading] = useState(true)

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const response = await plansAPI.getAll()
        if (response.data.success) {
          setPlans(response.data.data)
        }
      } catch (err) {
        console.error('Failed to fetch plans:', err)
      } finally {
        setPlansLoading(false)
      }
    }

    fetchPlans()
  }, [])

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
        {plansLoading ? (
          <div className="grid md:grid-cols-3 gap-8">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader className="text-center">
                  <div className="h-6 bg-gray-200 rounded w-1/2 mx-auto mb-4"></div>
                  <div className="h-8 bg-gray-200 rounded w-2/3 mx-auto mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-full"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 mb-6">
                    <div className="h-4 bg-gray-200 rounded w-2/3"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  </div>
                  <div className="space-y-2 mb-6">
                    {[1, 2, 3].map((j) => (
                      <div key={j} className="h-3 bg-gray-200 rounded w-full"></div>
                    ))}
                  </div>
                  <div className="h-10 bg-gray-200 rounded w-full"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-8">
            {plans.map((plan) => (
              <Card key={plan.name} className={`relative ${plan.name === 'Business' ? 'border-blue-500 border-2' : ''}`}>
                {plan.name === 'Business' && (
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
                      <strong>Max {plan.maxTenants || 'Unlimited'} toko</strong>
                    </div>
                    <div className="text-sm text-gray-600">
                      <strong>Max {plan.maxStaffPerTenant || 'Unlimited'} staff per toko</strong>
                    </div>
                  </div>
                  <ul className="space-y-2 mb-6">
                    {Array.isArray(plan.features) ? plan.features.map((feature) => (
                      <li key={feature} className="flex items-center">
                        <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    )) : (
                      <li className="text-sm text-gray-500">Fitur akan segera diumumkan</li>
                    )}
                  </ul>
                  <Link href="/register" className="block">
                    <Button 
                      className="w-full" 
                      variant={plan.name === 'Business' ? 'default' : 'outline'}
                    >
                      Pilih Paket
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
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