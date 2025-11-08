'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Store, Users, Package, Plus, ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { tenantsAPI } from '@/lib/api'
import { getUser } from '@/lib/auth'
import { formatDate } from '@/lib/utils'

interface Tenant {
  id: string
  name: string
  slug: string
  email?: string
  phone?: string
  createdAt: string
  stats: {
    staffCount: number
    productCount: number
    orderCount: number
  }
}

interface TenantsData {
  data: Tenant[]
  limits: {
    current: number
    maximum: number
    planName: string
  }
}

export default function DashboardPage() {
  const [tenants, setTenants] = useState<TenantsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const router = useRouter()
  const user = getUser()

  useEffect(() => {
    fetchTenants()
  }, [])

  const fetchTenants = async () => {
    try {
      const response = await tenantsAPI.getAll()
      if (response.data.success) {
        const tenantsData = response.data.data
        setTenants(tenantsData)
        
        // If user has only one tenant, redirect directly
        if (tenantsData.data.length === 1) {
          router.push(`/dashboard/${tenantsData.data[0].slug}`)
          return
        }
      }
    } catch (err: any) {
      setError('Gagal memuat data tenant')
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <Button onClick={fetchTenants}>Coba Lagi</Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const canAddTenant = tenants && tenants.limits.current < tenants.limits.maximum

  return (
    <DashboardLayout>
      <div className="p-6">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Selamat datang, {user?.name}!
          </h1>
          <p className="text-gray-600">
            Kelola semua toko Anda dari satu dashboard
          </p>
        </div>

        {/* Plan Info */}
        {tenants && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg">Paket Berlangganan</CardTitle>
              <CardDescription>
                Anda sedang menggunakan paket <strong>{tenants.limits.planName}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  <span className="font-medium">{tenants.limits.current}</span> dari{' '}
                  <span className="font-medium">{tenants.limits.maximum}</span> toko digunakan
                </div>
                <div className="flex-1 mx-4">
                  <div className="bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full" 
                      style={{ width: `${(tenants.limits.current / tenants.limits.maximum) * 100}%` }}
                    ></div>
                  </div>
                </div>
                {!canAddTenant && (
                  <Button variant="outline" size="sm">
                    Upgrade Paket
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tenants Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Add New Tenant Card */}
          {canAddTenant && (
            <Card className="border-dashed border-2 border-gray-300 hover:border-gray-400 transition-colors">
              <CardContent className="p-6 flex flex-col items-center justify-center text-center min-h-[200px]">
                <div className="h-12 w-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                  <Plus className="h-6 w-6 text-blue-600" />
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">Tambah Toko Baru</h3>
                <p className="text-sm text-gray-600 mb-4">
                  Buat toko baru untuk ekspansi bisnis Anda
                </p>
                <Link href="/dashboard/new-tenant">
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Buat Toko
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {/* Existing Tenants */}
          {tenants?.data.map((tenant) => (
            <Card key={tenant.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center space-x-3">
                  <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Store className="h-5 w-5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg truncate">{tenant.name}</CardTitle>
                    <CardDescription className="truncate">
                      {tenant.slug}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 flex items-center">
                      <Users className="h-4 w-4 mr-1" />
                      Staff
                    </span>
                    <span className="font-medium">{tenant.stats.staffCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 flex items-center">
                      <Package className="h-4 w-4 mr-1" />
                      Produk
                    </span>
                    <span className="font-medium">{tenant.stats.productCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Dibuat</span>
                    <span className="font-medium">{formatDate(tenant.createdAt)}</span>
                  </div>
                </div>
                
                <Link href={`/dashboard/${tenant.slug}`} className="block">
                  <Button className="w-full">
                    Buka Dashboard
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Empty State */}
        {tenants?.data.length === 0 && (
          <Card className="text-center p-8">
            <div className="h-16 w-16 bg-gray-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <Store className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Belum Ada Toko
            </h3>
            <p className="text-gray-600 mb-6">
              Buat toko pertama Anda untuk mulai menggunakan POS SIP
            </p>
            <Link href="/dashboard/new-tenant">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Buat Toko Pertama
              </Button>
            </Link>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}