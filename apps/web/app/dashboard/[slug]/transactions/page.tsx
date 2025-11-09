'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Receipt, Search, Filter, Eye, RotateCcw, Calendar, DollarSign, ShoppingBag, TrendingUp, User, AlertTriangle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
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
import { Badge } from '@/components/ui/badge'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { ordersAPI, staffAPI, tenantsAPI } from '@/lib/api'
import { formatDate, formatDateTime, formatCurrency } from '@/lib/utils'

interface Order {
  id: string
  orderNumber: string
  status: 'PENDING' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED'
  subtotal: number
  discount: number
  tax: number
  total: number
  paymentMethod: string
  paymentAmount: number
  changeAmount: number
  notes?: string
  createdAt: string
  staff?: {
    id: string
    name: string
  }
  orderItems: Array<{
    id: string
    productName: string
    quantity: number
    unitPrice: number
    totalPrice: number
    product: {
      id: string
      name: string
      sku?: string
      image?: string
    }
  }>
}

interface OrderData {
  orders: Order[]
  pagination: {
    page: number
    limit: number
    totalCount: number
    totalPages: number
  }
  summary: {
    totalRevenue: number
    totalOrders: number
    todayOrders: number
    todayRevenue: number
  }
}

interface Staff {
  id: string
  name: string
}

interface Tenant {
  id: string
  name: string
  slug: string
}

export default function TransactionsPage() {
  const params = useParams()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [orderData, setOrderData] = useState<OrderData | null>(null)
  const [staff, setStaff] = useState<Staff[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Filters
  const [statusFilter, setStatusFilter] = useState('all')
  const [staffFilter, setStaffFilter] = useState('all')
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  
  // Detail modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)
  
  // Refund modal
  const [showRefundDialog, setShowRefundDialog] = useState(false)
  const [refundNotes, setRefundNotes] = useState('')
  const [isProcessingRefund, setIsProcessingRefund] = useState(false)

  useEffect(() => {
    if (slug) {
      fetchTenantAndData()
    }
  }, [slug])

  useEffect(() => {
    if (tenant) {
      fetchOrders()
    }
  }, [tenant, statusFilter, staffFilter, paymentFilter, searchTerm, startDate, endDate, currentPage])

  const fetchTenantAndData = async () => {
    try {
      // Get tenant first
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
          
          // Get staff for filter
          const staffResponse = await staffAPI.getByTenant(tenantData.id)
          if (staffResponse.data.success) {
            setStaff(staffResponse.data.data)
          }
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

  const fetchOrders = async () => {
    if (!tenant) return

    try {
      const response = await ordersAPI.getByTenant(tenant.id, {
        status: statusFilter === 'all' ? undefined : statusFilter,
        staffId: staffFilter === 'all' ? undefined : staffFilter,
        paymentMethod: paymentFilter === 'all' ? undefined : paymentFilter,
        search: searchTerm || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page: currentPage,
        limit: 20,
      })

      if (response.data.success) {
        setOrderData(response.data.data)
      }
    } catch (err: any) {
      setError('Gagal memuat data transaksi')
    }
  }

  const handleViewDetail = (order: Order) => {
    setSelectedOrder(order)
    setShowDetailModal(true)
  }

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    if (!confirm(`Yakin ingin mengubah status transaksi menjadi ${newStatus}?`)) return

    try {
      await ordersAPI.updateStatus(orderId, { status: newStatus })
      await fetchOrders()
    } catch (err: any) {
      setError(err.response?.data?.error || 'Gagal mengubah status')
    }
  }

  const handleRefundClick = (order: Order) => {
    setSelectedOrder(order)
    setRefundNotes('')
    setShowRefundDialog(true)
  }

  const handleProcessRefund = async () => {
    if (!selectedOrder) return

    setIsProcessingRefund(true)
    try {
      await ordersAPI.updateStatus(selectedOrder.id, { 
        status: 'REFUNDED',
        notes: refundNotes.trim() || 'Refund diproses'
      })
      await fetchOrders()
      setShowRefundDialog(false)
      setShowDetailModal(false)
      setRefundNotes('')
    } catch (err: any) {
      setError(err.response?.data?.error || 'Gagal memproses refund')
    } finally {
      setIsProcessingRefund(false)
    }
  }

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-green-100 text-green-800'
      case 'PENDING':
        return 'bg-yellow-100 text-yellow-800'
      case 'CANCELLED':
        return 'bg-red-100 text-red-800'
      case 'REFUNDED':
        return 'bg-blue-100 text-blue-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'Selesai'
      case 'PENDING':
        return 'Pending'
      case 'CANCELLED':
        return 'Dibatalkan'
      case 'REFUNDED':
        return 'Refund'
      default:
        return status
    }
  }

  const clearFilters = () => {
    setStatusFilter('all')
    setStaffFilter('all')
    setPaymentFilter('all')
    setSearchTerm('')
    setStartDate('')
    setEndDate('')
    setCurrentPage(1)
  }

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data transaksi...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !orderData) {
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Riwayat Transaksi</h1>
            <p className="text-gray-600">
              Kelola dan pantau semua transaksi dari aplikasi POS
            </p>
          </div>
          <Button onClick={clearFilters} variant="outline">
            <Filter className="mr-2 h-4 w-4" />
            Reset Filter
          </Button>
        </div>

        {/* Stats Cards */}
        {orderData && (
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
                      {formatCurrency(orderData.summary.totalRevenue)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <Receipt className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Transaksi</p>
                    <p className="text-2xl font-bold text-gray-900">{orderData.summary.totalOrders}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-orange-100 rounded-lg">
                    <Calendar className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Transaksi Hari Ini</p>
                    <p className="text-2xl font-bold text-gray-900">{orderData.summary.todayOrders}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-purple-100 rounded-lg">
                    <TrendingUp className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Pendapatan Hari Ini</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formatCurrency(orderData.summary.todayRevenue)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Filter Transaksi</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <div>
                <Label>Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Status</SelectItem>
                    <SelectItem value="COMPLETED">Selesai</SelectItem>
                    <SelectItem value="PENDING">Pending</SelectItem>
                    <SelectItem value="CANCELLED">Dibatalkan</SelectItem>
                    <SelectItem value="REFUNDED">Refund</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Staff</Label>
                <Select value={staffFilter} onValueChange={setStaffFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Staff" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Staff</SelectItem>
                    {staff.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Payment</Label>
                <Select value={paymentFilter} onValueChange={setPaymentFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="Payment" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Payment</SelectItem>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="CARD">Card</SelectItem>
                    <SelectItem value="QRIS">QRIS</SelectItem>
                    <SelectItem value="TRANSFER">Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Tanggal Mulai</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div>
                <Label>Tanggal Selesai</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>

              <div>
                <Label>Pencarian</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="No. transaksi, staff..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Order Detail Modal */}
        <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
          <DialogContent className="sm:max-w-[700px] max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Detail Transaksi</DialogTitle>
              <DialogDescription>
                {selectedOrder?.orderNumber} - {getStatusLabel(selectedOrder?.status || '')}
              </DialogDescription>
            </DialogHeader>
            
            {selectedOrder && (
              <div className="space-y-4">
                {/* Order Info */}
                <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                  <div>
                    <p className="text-sm text-gray-600">No. Transaksi</p>
                    <p className="font-medium">{selectedOrder.orderNumber}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Tanggal</p>
                    <p className="font-medium">{formatDateTime(selectedOrder.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Staff</p>
                    <p className="font-medium">{selectedOrder.staff?.name || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Payment</p>
                    <p className="font-medium">{selectedOrder.paymentMethod}</p>
                  </div>
                </div>

                {/* Order Items */}
                <div>
                  <h4 className="font-medium mb-2">Item Transaksi</h4>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Produk</TableHead>
                        <TableHead>Qty</TableHead>
                        <TableHead>Harga</TableHead>
                        <TableHead>Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedOrder.orderItems.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="flex items-center space-x-3">
                              {item.product.image ? (
                                <img 
                                  src={item.product.image.startsWith('http') ? item.product.image : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'}${item.product.image.replace('/api', '')}`}
                                  alt={item.productName}
                                  className="w-8 h-8 object-cover rounded"
                                />
                              ) : (
                                <div className="w-8 h-8 bg-gray-200 rounded flex items-center justify-center">
                                  <ShoppingBag className="h-4 w-4 text-gray-400" />
                                </div>
                              )}
                              <div>
                                <p className="font-medium">{item.productName}</p>
                                {item.product.sku && (
                                  <p className="text-xs text-gray-500">SKU: {item.product.sku}</p>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{formatCurrency(item.unitPrice)}</TableCell>
                          <TableCell>{formatCurrency(item.totalPrice)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Order Total */}
                <div className="space-y-2 p-4 bg-gray-50 rounded-lg">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>{formatCurrency(selectedOrder.subtotal)}</span>
                  </div>
                  {selectedOrder.discount > 0 && (
                    <div className="flex justify-between">
                      <span>Diskon:</span>
                      <span>-{formatCurrency(selectedOrder.discount)}</span>
                    </div>
                  )}
                  {selectedOrder.tax > 0 && (
                    <div className="flex justify-between">
                      <span>Pajak:</span>
                      <span>{formatCurrency(selectedOrder.tax)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-lg border-t pt-2">
                    <span>Total:</span>
                    <span>{formatCurrency(selectedOrder.total)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Bayar:</span>
                    <span>{formatCurrency(selectedOrder.paymentAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Kembalian:</span>
                    <span>{formatCurrency(selectedOrder.changeAmount)}</span>
                  </div>
                </div>

                {/* Actions */}
                {selectedOrder.status === 'COMPLETED' && (
                  <div className="flex space-x-2">
                    <Button
                      onClick={() => handleRefundClick(selectedOrder)}
                      variant="outline"
                      className="text-blue-600 hover:text-blue-700"
                    >
                      <RotateCcw className="mr-2 h-4 w-4" />
                      Refund
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Refund Confirmation Dialog */}
        <AlertDialog open={showRefundDialog} onOpenChange={setShowRefundDialog}>
          <AlertDialogContent className="sm:max-w-[500px]">
            <AlertDialogHeader>
              <div className="flex items-center space-x-2">
                <AlertTriangle className="h-5 w-5 text-orange-600" />
                <AlertDialogTitle>Konfirmasi Refund</AlertDialogTitle>
              </div>
              <AlertDialogDescription>
                Anda akan memproses refund untuk transaksi <strong>{selectedOrder?.orderNumber}</strong>
                <br />
                Total: <strong>{selectedOrder && formatCurrency(selectedOrder.total)}</strong>
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div className="space-y-4 py-4">
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-start space-x-2">
                  <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-yellow-800">
                    <p className="font-medium mb-1">Peringatan:</p>
                    <ul className="list-disc list-inside space-y-1 text-xs">
                      <li>Stok produk akan dikembalikan secara otomatis</li>
                      <li>Refund ini tidak dapat dibatalkan</li>
                      <li>Pastikan pembayaran refund telah diatur dengan pelanggan</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="refund-notes">Catatan Refund</Label>
                <Textarea
                  id="refund-notes"
                  placeholder="Masukkan alasan atau catatan untuk refund ini..."
                  value={refundNotes}
                  onChange={(e) => setRefundNotes(e.target.value)}
                  className="mt-1"
                  rows={3}
                />
              </div>

              {selectedOrder && (
                <div className="p-3 bg-gray-50 rounded-lg text-sm">
                  <h4 className="font-medium mb-2">Detail Produk yang akan dikembalikan:</h4>
                  <div className="space-y-1">
                    {selectedOrder.orderItems.map((item) => (
                      <div key={item.id} className="flex justify-between">
                        <span>{item.productName}</span>
                        <span>{item.quantity} pcs</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <AlertDialogFooter>
              <AlertDialogCancel disabled={isProcessingRefund}>
                Batal
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleProcessRefund}
                disabled={isProcessingRefund}
                className="bg-red-600 hover:bg-red-700"
              >
                {isProcessingRefund ? 'Memproses...' : 'Proses Refund'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Transactions Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Receipt className="mr-2 h-5 w-5" />
              Daftar Transaksi ({orderData?.pagination.totalCount || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!orderData || orderData.orders.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Receipt className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>Belum ada transaksi</p>
                <p className="text-sm">Transaksi akan muncul di sini ketika ada penjualan</p>
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>No. Transaksi</TableHead>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Staff</TableHead>
                      <TableHead>Items</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orderData.orders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{order.orderNumber}</p>
                            <p className="text-xs text-gray-500">
                              {formatDate(order.createdAt)}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{formatDate(order.createdAt)}</p>
                            <p className="text-xs text-gray-500">
                              {formatDateTime(order.createdAt)}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <User className="h-4 w-4 text-gray-400" />
                            <span>{order.staff?.name || 'N/A'}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">
                            {order.orderItems.length} item{order.orderItems.length > 1 ? 's' : ''}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="font-medium text-green-600">
                            {formatCurrency(order.total)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {order.paymentMethod}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge className={getStatusBadgeColor(order.status)}>
                            {getStatusLabel(order.status)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewDetail(order)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {/* Pagination */}
                {orderData.pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center space-x-2 mt-6">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(currentPage - 1)}
                      disabled={currentPage === 1}
                    >
                      Sebelumnya
                    </Button>
                    <span className="text-sm text-gray-600">
                      Halaman {currentPage} dari {orderData.pagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(currentPage + 1)}
                      disabled={currentPage === orderData.pagination.totalPages}
                    >
                      Selanjutnya
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}