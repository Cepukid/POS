'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { BarChart3, Users, Package, TrendingUp, Store, Calendar } from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { tenantsAPI } from '@/lib/api'
import { formatRupiah, formatDate } from '@/lib/utils'

interface Tenant {
  id: string
  name: string
  slug: string
  email?: string
  phone?: string
  address?: string
  createdAt: string
  stats: {
    staffCount: number
    productCount: number
    orderCount: number
  }
}

export default function TenantDashboardPage() {
  const params = useParams()
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const slug = params.slug as string

  useEffect(() => {
    if (slug) {
      fetchTenantBySlug()
    }
  }, [slug])

  const fetchTenantBySlug = async () => {
    try {
      // First get all tenants to find the one with matching slug
      const response = await tenantsAPI.getAll()
      if (response.data.success) {
        const tenantData = response.data.data.find((t: Tenant) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
        } else {
          setError('Toko tidak ditemukan')
        }
      }
    } catch (err: any) {
      setError('Gagal memuat data toko')
    } finally {
      setIsLoading(false)
    }
  }

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat dashboard...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error || !tenant) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error || 'Toko tidak ditemukan'}</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const stats = [
    {
      title: 'Total Staff',
      value: tenant.stats.staffCount,
      description: 'Staff aktif',
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100'
    },
    {
      title: 'Total Produk',
      value: tenant.stats.productCount,
      description: 'Produk aktif',
      icon: Package,
      color: 'text-green-600',
      bgColor: 'bg-green-100'
    },
    {
      title: 'Total Transaksi',
      value: tenant.stats.orderCount,
      description: 'Semua waktu',
      icon: BarChart3,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100'
    },
    {
      title: 'Penjualan Hari Ini',
      value: 'Rp 0',
      description: 'Belum ada transaksi',
      icon: TrendingUp,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100'
    }
  ]

  return (
    <DashboardLayout tenant={tenant}>
      <div className="p-6">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-3 mb-2">
            <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <Store className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{tenant.name}</h1>
              <p className="text-gray-600">Dashboard overview dan statistik</p>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {stats.map((stat) => (
            <Card key={stat.title}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
                    <p className="text-xs text-gray-500 mt-1">{stat.description}</p>
                  </div>
                  <div className={`h-12 w-12 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                    <stat.icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Content Grid */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Tenant Info */}
          <Card>
            <CardHeader>
              <CardTitle>Informasi Toko</CardTitle>
              <CardDescription>Detail informasi toko Anda</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-600">Nama Toko</label>
                <p className="text-gray-900">{tenant.name}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-600">URL Toko</label>
                <p className="text-gray-900 font-mono text-sm">possip.id/{tenant.slug}</p>
              </div>
              {tenant.email && (
                <div>
                  <label className="text-sm font-medium text-gray-600">Email</label>
                  <p className="text-gray-900">{tenant.email}</p>
                </div>
              )}
              {tenant.phone && (
                <div>
                  <label className="text-sm font-medium text-gray-600">Telepon</label>
                  <p className="text-gray-900">{tenant.phone}</p>
                </div>
              )}
              {tenant.address && (
                <div>
                  <label className="text-sm font-medium text-gray-600">Alamat</label>
                  <p className="text-gray-900">{tenant.address}</p>
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-gray-600">Dibuat</label>
                <p className="text-gray-900 flex items-center">
                  <Calendar className="h-4 w-4 mr-1" />
                  {formatDate(tenant.createdAt)}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
              <CardDescription>Aksi cepat untuk mengelola toko</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3">
                <button className="p-3 text-left border rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex items-center space-x-3">
                    <Users className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="font-medium text-gray-900">Kelola Staff</p>
                      <p className="text-sm text-gray-600">Tambah atau edit staff</p>
                    </div>
                  </div>
                </button>
                <button className="p-3 text-left border rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex items-center space-x-3">
                    <Package className="h-5 w-5 text-green-600" />
                    <div>
                      <p className="font-medium text-gray-900">Kelola Produk</p>
                      <p className="text-sm text-gray-600">Tambah atau edit produk</p>
                    </div>
                  </div>
                </button>
                <button className="p-3 text-left border rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex items-center space-x-3">
                    <BarChart3 className="h-5 w-5 text-purple-600" />
                    <div>
                      <p className="font-medium text-gray-900">Lihat Laporan</p>
                      <p className="text-sm text-gray-600">Analisis penjualan dan kinerja</p>
                    </div>
                  </div>
                </button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity (Placeholder) */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Aktivitas Terkini</CardTitle>
            <CardDescription>Transaksi dan aktivitas terbaru</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8 text-gray-500">
              <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>Belum ada aktivitas</p>
              <p className="text-sm">Transaksi dan aktivitas akan muncul di sini</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}