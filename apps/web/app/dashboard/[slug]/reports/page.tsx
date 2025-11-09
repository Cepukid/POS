'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { BarChart3, TrendingUp, DollarSign, ShoppingBag, Users, Calendar, Download, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { ordersAPI, tenantsAPI } from '@/lib/api'
import { formatDate, formatCurrency } from '@/lib/utils'

interface Tenant {
  id: string
  name: string
  slug: string
}

interface OrderStats {
  totalOrders: number
  revenue: number
  averageOrder: number
  topProducts: Array<{
    productId: string
    productName: string
    _sum: {
      quantity: number
      totalPrice: number
    }
    _count: {
      id: number
    }
  }>
  paymentMethods: Array<{
    paymentMethod: string
    _count: {
      id: number
    }
    _sum: {
      total: number
    }
  }>
  period: {
    start: string
    end: string
    label: string
  }
}

export default function ReportsPage() {
  const params = useParams()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [stats, setStats] = useState<OrderStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedPeriod, setSelectedPeriod] = useState('month')
  
  // Additional analytics states
  const [dailyStats, setDailyStats] = useState<any[]>([])
  const [weeklyStats, setWeeklyStats] = useState<any[]>([])
  const [monthlyStats, setMonthlyStats] = useState<any[]>([])

  useEffect(() => {
    if (slug) {
      fetchTenantAndData()
    }
  }, [slug])

  useEffect(() => {
    if (tenant) {
      fetchStats()
    }
  }, [tenant, selectedPeriod])

  const fetchTenantAndData = async () => {
    try {
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
        } else {
          setError('Toko tidak ditemukan')
        }
      }
    } catch (err: any) {
      setError('Gagal memuat data')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchStats = async () => {
    if (!tenant) return

    try {
      const response = await ordersAPI.getStats(tenant.id, selectedPeriod)
      if (response.data.success) {
        setStats(response.data.data)
      }

      // Fetch additional analytics data
      await fetchAnalyticsData()
    } catch (err: any) {
      setError('Gagal memuat statistik')
    }
  }

  const fetchAnalyticsData = async () => {
    if (!tenant) return

    try {
      // Fetch last 7 days for daily trend
      const dailyPromises = Array.from({ length: 7 }, (_, i) => {
        const date = new Date()
        date.setDate(date.getDate() - i)
        const dateStr = date.toISOString().split('T')[0]
        
        return ordersAPI.getByTenant(tenant.id, {
          startDate: dateStr,
          endDate: dateStr,
          status: 'COMPLETED',
        }).then(res => ({
          date: dateStr,
          orders: res.data.success ? res.data.data.summary.todayOrders : 0,
          revenue: res.data.success ? res.data.data.summary.todayRevenue : 0,
        }))
      })

      const dailyResults = await Promise.all(dailyPromises)
      setDailyStats(dailyResults.reverse())

      // Fetch last 4 weeks for weekly trend
      const weeklyPromises = Array.from({ length: 4 }, (_, i) => {
        const endDate = new Date()
        endDate.setDate(endDate.getDate() - (i * 7))
        const startDate = new Date(endDate)
        startDate.setDate(startDate.getDate() - 6)
        
        return ordersAPI.getByTenant(tenant.id, {
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
          status: 'COMPLETED',
        }).then(res => ({
          week: `Week ${4 - i}`,
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
          orders: res.data.success ? res.data.data.pagination.totalCount : 0,
          revenue: res.data.success ? res.data.data.summary.totalRevenue : 0,
        }))
      })

      const weeklyResults = await Promise.all(weeklyPromises)
      setWeeklyStats(weeklyResults.reverse())

    } catch (err: any) {
      console.error('Analytics fetch error:', err)
    }
  }

  const exportReport = async () => {
    // TODO: Implement report export functionality
    alert('Export functionality akan diimplementasi')
  }

  const getPeriodLabel = (period: string) => {
    switch (period) {
      case 'today': return 'Hari Ini'
      case 'week': return '7 Hari Terakhir'
      case 'month': return '30 Hari Terakhir'
      case 'year': return '1 Tahun Terakhir'
      default: return period
    }
  }

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data laporan...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !stats) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <Button onClick={fetchTenantAndData}>Coba Lagi</Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout tenant={tenant || undefined}>
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Laporan & Analisis</h1>
            <p className="text-gray-600">
              Analisis performa penjualan dan tren bisnis
            </p>
          </div>
          <div className="flex space-x-2">
            <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Pilih periode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="today">Hari Ini</SelectItem>
                <SelectItem value="week">7 Hari Terakhir</SelectItem>
                <SelectItem value="month">30 Hari Terakhir</SelectItem>
                <SelectItem value="year">1 Tahun Terakhir</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={fetchStats} variant="outline">
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={exportReport}>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </div>

        {/* Period Info */}
        {stats && (
          <div className="mb-6">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Periode Analisis</p>
                    <p className="font-medium">{getPeriodLabel(selectedPeriod)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">Rentang Tanggal</p>
                    <p className="font-medium">
                      {formatDate(stats.period.start)} - {formatDate(stats.period.end)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Main Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <DollarSign className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Pendapatan</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatCurrency(stats.revenue || 0)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <ShoppingBag className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Transaksi</p>
                    <p className="text-2xl font-bold text-gray-900">{stats.totalOrders}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-orange-100 rounded-lg">
                    <TrendingUp className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Rata-rata Transaksi</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatCurrency(stats.averageOrder || 0)}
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
                    <p className="text-sm font-medium text-gray-600">Produk Terjual</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {stats.topProducts.reduce((sum, p) => sum + (p._sum.quantity || 0), 0)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Charts and Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Daily Trend */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Calendar className="mr-2 h-5 w-5" />
                Tren Harian (7 Hari Terakhir)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {dailyStats.length > 0 ? (
                <div className="space-y-4">
                  {dailyStats.map((day, index) => (
                    <div key={day.date} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="font-medium">{formatDate(day.date)}</p>
                        <p className="text-sm text-gray-600">{day.orders} transaksi</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-green-600">{formatCurrency(day.revenue)}</p>
                        <div className="w-32 bg-gray-200 rounded-full h-2 mt-1">
                          <div 
                            className="bg-green-600 h-2 rounded-full" 
                            style={{ 
                              width: `${Math.max(5, Math.min(100, (day.revenue / Math.max(...dailyStats.map(d => d.revenue))) * 100))}%` 
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">Belum ada data</p>
              )}
            </CardContent>
          </Card>

          {/* Payment Methods */}
          {stats && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <DollarSign className="mr-2 h-5 w-5" />
                  Metode Pembayaran
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stats.paymentMethods.length > 0 ? (
                  <div className="space-y-4">
                    {stats.paymentMethods.map((method) => {
                      const percentage = stats.totalOrders > 0 
                        ? (method._count.id / stats.totalOrders) * 100 
                        : 0
                      
                      return (
                        <div key={method.paymentMethod} className="space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="font-medium">{method.paymentMethod || 'N/A'}</span>
                            <div className="text-right">
                              <p className="font-medium">{formatCurrency(method._sum.total || 0)}</p>
                              <p className="text-sm text-gray-600">{method._count.id} transaksi</p>
                            </div>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-blue-600 h-2 rounded-full" 
                              style={{ width: `${Math.max(5, percentage)}%` }}
                            />
                          </div>
                          <p className="text-xs text-gray-500">{percentage.toFixed(1)}%</p>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-4">Belum ada data pembayaran</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Top Products */}
        {stats && stats.topProducts.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center">
                <TrendingUp className="mr-2 h-5 w-5" />
                Produk Terlaris
              </CardTitle>
              <CardDescription>
                Produk dengan penjualan terbanyak dalam periode {getPeriodLabel(selectedPeriod).toLowerCase()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ranking</TableHead>
                    <TableHead>Nama Produk</TableHead>
                    <TableHead>Terjual</TableHead>
                    <TableHead>Transaksi</TableHead>
                    <TableHead>Total Pendapatan</TableHead>
                    <TableHead>Rata-rata/Transaksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stats.topProducts.map((product, index) => (
                    <TableRow key={product.productId}>
                      <TableCell>
                        <div className="flex items-center">
                          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium ${
                            index === 0 ? 'bg-yellow-100 text-yellow-800' :
                            index === 1 ? 'bg-gray-100 text-gray-800' :
                            index === 2 ? 'bg-orange-100 text-orange-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {index + 1}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{product.productName}</p>
                          <p className="text-sm text-gray-500">ID: {product.productId.slice(-8)}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{product._sum.quantity || 0}</span>
                      </TableCell>
                      <TableCell>
                        <span>{product._count.id}</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-green-600">
                          {formatCurrency(product._sum.totalPrice || 0)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span>
                          {formatCurrency((product._sum.totalPrice || 0) / Math.max(1, product._count.id))}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Weekly Trends */}
        {weeklyStats.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="mr-2 h-5 w-5" />
                Tren Mingguan (4 Minggu Terakhir)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {weeklyStats.map((week) => (
                  <div key={week.week} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">{week.week}</p>
                      <p className="text-sm text-gray-600">
                        {formatDate(week.startDate)} - {formatDate(week.endDate)}
                      </p>
                      <p className="text-sm text-gray-600">{week.orders} transaksi</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-green-600">
                        {formatCurrency(week.revenue)}
                      </p>
                      <div className="w-48 bg-gray-200 rounded-full h-3 mt-2">
                        <div 
                          className="bg-green-600 h-3 rounded-full" 
                          style={{ 
                            width: `${Math.max(5, Math.min(100, (week.revenue / Math.max(...weeklyStats.map(w => w.revenue))) * 100))}%` 
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}