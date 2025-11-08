'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Store, Users, Package, Plus, ArrowRight, BarChart3 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { tenantsAPI, authAPI } from '@/lib/api'
import { formatDate } from '@/lib/utils'

interface Tenant {
  id: string
  name: string
  slug: string
  email?: string
  phone?: string
  createdAt: string
}

interface User {
  id: string
  name: string
  email: string
  plan?: {
    id: string
    name: string
    maxTenants: number | null
  }
}

interface TenantsResponse {
  success: boolean
  data: Tenant[]
  limits: {
    current: number
    maximum: number | null
    planName: string
  }
}

export default function DashboardPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [limits, setLimits] = useState<{current: number, maximum: number | null, planName: string} | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const router = useRouter()

  useEffect(() => {
    fetchTenants()
  }, [])

  const fetchTenants = async () => {
    try {
      const [tenantsResponse, userResponse] = await Promise.all([
        tenantsAPI.getAll(),
        authAPI.me()
      ])
      
      if (tenantsResponse.data.success) {
        // API returns direct array in data field
        setTenants(tenantsResponse.data.data || [])
        setLimits(tenantsResponse.data.limits)
      }
      
      if (userResponse.data.success) {
        setUser(userResponse.data.data)
      }
    } catch (err: any) {
setError('Gagal memuat data dashboard')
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

  const canAddTenant = limits && (
    limits.maximum === null || 
    limits.current < limits.maximum
  )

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

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <Store className="h-6 w-6 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Toko</p>
                  <p className="text-2xl font-bold text-gray-900">{tenants.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Users className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Paket Aktif</p>
                  <p className="text-lg font-bold text-gray-900">{user?.plan?.name || 'Tidak ada'}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-orange-100 rounded-lg">
                  <Package className="h-6 w-6 text-orange-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Limit Toko</p>
                  <p className="text-lg font-bold text-gray-900">
                    {user?.plan?.maxTenants || 'Unlimited'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <BarChart3 className="h-6 w-6 text-purple-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Status</p>
                  <p className="text-lg font-bold text-green-600">Aktif</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/tenants')}>
            <CardContent className="p-6 text-center">
              <Store className="h-8 w-8 text-blue-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Kelola Toko</h3>
              <p className="text-sm text-gray-600">Tambah, edit, atau hapus toko Anda</p>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/plans')}>
            <CardContent className="p-6 text-center">
              <Package className="h-8 w-8 text-green-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Upgrade Paket</h3>
              <p className="text-sm text-gray-600">Tingkatkan fitur dan kapasitas</p>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/account')}>
            <CardContent className="p-6 text-center">
              <Users className="h-8 w-8 text-orange-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Pengaturan</h3>
              <p className="text-sm text-gray-600">Kelola profil dan keamanan akun</p>
            </CardContent>
          </Card>

          {canAddTenant && (
            <Card className="cursor-pointer hover:shadow-md transition-shadow border-dashed border-2 border-gray-300" onClick={() => router.push('/tenants')}>
              <CardContent className="p-6 text-center">
                <Plus className="h-8 w-8 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-600 mb-2">Tambah Toko</h3>
                <p className="text-sm text-gray-500">Buat toko baru</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Tenants List */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Daftar Toko Anda</CardTitle>
                <CardDescription>
                  Klik toko untuk masuk ke dashboard toko tersebut
                </CardDescription>
              </div>
              {canAddTenant && (
                <Button onClick={() => router.push('/tenants')}>
                  <Plus className="mr-2 h-4 w-4" />
                  Tambah Toko
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {tenants.length === 0 ? (
              <div className="text-center py-8">
                <Store className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Belum ada toko</h3>
                <p className="text-gray-600 mb-4">
                  Buat toko pertama Anda untuk mulai menggunakan sistem POS
                </p>
                {canAddTenant && (
                  <Button onClick={() => router.push('/tenants')}>
                    <Plus className="mr-2 h-4 w-4" />
                    Buat Toko Pertama
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {tenants.map((tenant) => (
                  <Card 
                    key={tenant.id}
                    className="cursor-pointer hover:shadow-md transition-all hover:scale-105"
                    onClick={() => router.push(`/dashboard/${tenant.slug}`)}
                  >
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center space-x-3">
                          <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                            <Store className="h-5 w-5 text-blue-600" />
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-gray-900">{tenant.name}</h3>
                            <p className="text-sm text-gray-600">/{tenant.slug}</p>
                          </div>
                        </div>
                        <ArrowRight className="h-5 w-5 text-gray-400" />
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Dibuat:</span>
                          <span className="font-medium">{formatDate(tenant.createdAt)}</span>
                        </div>
                        {tenant.email && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Email:</span>
                            <span className="font-medium">{tenant.email}</span>
                          </div>
                        )}
                        {tenant.phone && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Phone:</span>
                            <span className="font-medium">{tenant.phone}</span>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Plan Limit Warning */}
        {!canAddTenant && user?.plan && user.plan.maxTenants && (
          <Card className="mt-6 border-orange-200 bg-orange-50">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 text-orange-600">
                <Package className="h-4 w-4" />
                <span className="text-sm">
                  Anda telah mencapai batas maksimum {user.plan.maxTenants} toko untuk paket {user.plan.name}.{' '}
                  <Button variant="link" className="p-0 h-auto text-orange-600 underline" onClick={() => router.push('/plans')}>
                    Upgrade paket
                  </Button>{' '}
                  untuk menambah lebih banyak toko.
                </span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}