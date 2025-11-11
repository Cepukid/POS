'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { 
  Clock, 
  User, 
  DollarSign, 
  ShoppingBag, 
  Calendar, 
  FileText, 
  ArrowLeft,
  TrendingUp,
  CreditCard,
  Package
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { shiftsAPI, tenantsAPI } from '@/lib/api'
import { formatDate, formatCurrency, formatTime } from '@/lib/utils'

interface Tenant {
  id: string
  name: string
  slug: string
}

interface ShiftDetail {
  shift: {
    id: string
    clockIn: string
    clockOut: string | null
    shiftDate: string
    totalHours: number | null
    notes: string | null
    staff: {
      id: string
      name: string
      role: string
    }
    tenant: {
      id: string
      name: string
      slug: string
    }
    orders: Array<{
      id: string
      orderNumber: string
      total: string
      status: string
      paymentMethod: string
      createdAt: string
      orderItems: Array<{
        id: string
        quantity: number
        unitPrice: string
        totalPrice: string
        product: {
          name: string
        }
      }>
    }>
  }
  statistics: {
    totalOrders: number
    totalRevenue: number
    averageOrder: number
    actualHours: number
    paymentMethods: Record<string, number>
    topProducts: Array<{
      name: string
      quantity: number
      revenue: number
    }>
  }
}

export default function ShiftDetailPage() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string
  const shiftId = params.id as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [shiftDetail, setShiftDetail] = useState<ShiftDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (slug && shiftId) {
      fetchData()
    }
  }, [slug, shiftId])

  const fetchData = async () => {
    try {
      // Fetch tenant and shift detail
      const [tenantsResponse, shiftResponse] = await Promise.all([
        tenantsAPI.getAll(),
        shiftsAPI.getById(shiftId)
      ])

      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
        }
      }

      if (shiftResponse.data.success) {
        setShiftDetail(shiftResponse.data.data)
      }
    } catch (err: any) {
      setError('Gagal memuat detail shift')
    } finally {
      setIsLoading(false)
    }
  }

  const getShiftDuration = () => {
    if (!shiftDetail?.shift) return '-'
    
    const { clockIn, clockOut } = shiftDetail.shift
    if (!clockOut) return 'Sedang berlangsung'
    
    const start = new Date(clockIn)
    const end = new Date(clockOut)
    const diffMs = end.getTime() - start.getTime()
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    
    return `${diffHours} jam ${diffMinutes} menit`
  }

  const getShiftStatus = () => {
    if (!shiftDetail?.shift) return 'Unknown'
    return shiftDetail.shift.clockOut ? 'Selesai' : 'Aktif'
  }

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat detail shift...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error || !shiftDetail) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error || 'Shift tidak ditemukan'}</p>
            <Button onClick={() => router.back()}>Kembali</Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const { shift, statistics } = shiftDetail

  return (
    <DashboardLayout tenant={tenant || undefined}>
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-4">
            <Button 
              onClick={() => router.push(`/dashboard/${slug}/shifts/reports`)}
              variant="outline"
              size="sm"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Kembali
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Detail Shift</h1>
              <p className="text-gray-600">
                Laporan lengkap shift {shift.staff.name} - {formatDate(shift.shiftDate)}
              </p>
            </div>
          </div>
          <Badge variant={shift.clockOut ? 'default' : 'secondary'} className="text-sm">
            {getShiftStatus()}
          </Badge>
        </div>

        {/* Shift Info */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <User className="mr-2 h-5 w-5" />
                Informasi Staff
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-gray-600">Nama:</span>
                  <span className="font-medium">{shift.staff.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Role:</span>
                  <Badge variant="outline">{shift.staff.role}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Toko:</span>
                  <span className="font-medium">{shift.tenant.name}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Clock className="mr-2 h-5 w-5" />
                Waktu Shift
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-gray-600">Tanggal Shift:</span>
                  <span className="font-medium">{formatDate(shift.shiftDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Clock In:</span>
                  <span className="font-medium">{formatTime(shift.clockIn)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Clock Out:</span>
                  <span className="font-medium">
                    {shift.clockOut ? formatTime(shift.clockOut) : '-'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Durasi:</span>
                  <span className="font-medium text-orange-600">{getShiftDuration()}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-green-100 rounded-lg">
                  <DollarSign className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                  <p className="text-2xl font-bold text-green-600">
                    {formatCurrency(statistics.totalRevenue)}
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
                  <p className="text-sm font-medium text-gray-600">Total Orders</p>
                  <p className="text-2xl font-bold text-blue-600">
                    {statistics.totalOrders}
                  </p>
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
                  <p className="text-sm font-medium text-gray-600">Rata-rata Order</p>
                  <p className="text-2xl font-bold text-orange-600">
                    {formatCurrency(statistics.averageOrder)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <Clock className="h-6 w-6 text-purple-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Jam Kerja</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {Math.round(statistics.actualHours * 10) / 10}j
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Charts and Analytics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Payment Methods */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <CreditCard className="mr-2 h-5 w-5" />
                Metode Pembayaran
              </CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(statistics.paymentMethods).length > 0 ? (
                <div className="space-y-4">
                  {Object.entries(statistics.paymentMethods).map(([method, amount]) => {
                    const percentage = statistics.totalRevenue > 0 
                      ? (amount / statistics.totalRevenue) * 100 
                      : 0
                    
                    return (
                      <div key={method} className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="font-medium">{method}</span>
                          <div className="text-right">
                            <p className="font-medium">{formatCurrency(amount)}</p>
                            <p className="text-sm text-gray-600">{percentage.toFixed(1)}%</p>
                          </div>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-blue-600 h-2 rounded-full" 
                            style={{ width: `${Math.max(5, percentage)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">Belum ada data pembayaran</p>
              )}
            </CardContent>
          </Card>

          {/* Top Products */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Package className="mr-2 h-5 w-5" />
                Produk Terlaris
              </CardTitle>
            </CardHeader>
            <CardContent>
              {statistics.topProducts.length > 0 ? (
                <div className="space-y-4">
                  {statistics.topProducts.map((product, index) => (
                    <div key={product.name} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium ${
                          index === 0 ? 'bg-yellow-100 text-yellow-800' :
                          index === 1 ? 'bg-gray-100 text-gray-800' :
                          index === 2 ? 'bg-orange-100 text-orange-800' :
                          'bg-blue-100 text-blue-800'
                        }`}>
                          {index + 1}
                        </div>
                        <div>
                          <p className="font-medium">{product.name}</p>
                          <p className="text-sm text-gray-600">{product.quantity} terjual</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-green-600">{formatCurrency(product.revenue)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">Belum ada data produk</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Orders List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileText className="mr-2 h-5 w-5" />
              Riwayat Transaksi
              <Badge variant="secondary" className="ml-2">
                {shift.orders.length} transaksi
              </Badge>
            </CardTitle>
            <CardDescription>
              Semua transaksi yang dilakukan selama shift ini
            </CardDescription>
          </CardHeader>
          <CardContent>
            {shift.orders.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order Number</TableHead>
                    <TableHead>Waktu</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Pembayaran</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shift.orders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell>
                        <span className="font-medium">{order.orderNumber}</span>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{formatTime(order.createdAt)}</p>
                          <p className="text-sm text-gray-500">{formatDate(order.createdAt)}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {order.orderItems.slice(0, 2).map((item, idx) => (
                            <p key={idx}>
                              {item.quantity}x {item.product?.name || 'Unknown Product'}
                            </p>
                          ))}
                          {order.orderItems.length > 2 && (
                            <p className="text-gray-500">
                              +{order.orderItems.length - 2} lainnya
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-green-600">
                          {formatCurrency(parseFloat(order.total))}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {order.paymentMethod}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={order.status === 'COMPLETED' ? 'default' : 'secondary'}>
                          {order.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8">
                <ShoppingBag className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Belum ada transaksi
                </h3>
                <p className="text-gray-600">
                  Tidak ada transaksi yang dilakukan selama shift ini
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Notes */}
        {shift.notes && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Catatan Shift</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700 whitespace-pre-wrap">{shift.notes}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}