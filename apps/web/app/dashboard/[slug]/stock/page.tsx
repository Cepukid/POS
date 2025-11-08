'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Package, TrendingUp, TrendingDown, AlertTriangle, History, Download, Upload, Search, Filter, ExternalLink } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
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

import { productsAPI, stockAPI, tenantsAPI } from '@/lib/api'
import Link from 'next/link'
import { formatDate, formatDateTime, formatCurrency } from '@/lib/utils'

interface Product {
  id: string
  name: string
  sku?: string
  stock: number
  minStock: number
  price: number
  category?: {
    id: string
    name: string
    color?: string
  }
}

interface StockMovement {
  id: string
  type: 'IN' | 'OUT' | 'ADJUSTMENT'
  quantity: number
  reason?: string
  reference?: string
  createdAt: string
  product: {
    name: string
    sku?: string
  }
}

interface StockData {
  movements: StockMovement[]
  pagination: {
    page: number
    limit: number
    totalCount: number
    totalPages: number
  }
}

interface Tenant {
  id: string
  name: string
  slug: string
}

export default function StockPage() {
  const params = useParams()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([])
  const [stockMovements, setStockMovements] = useState<StockData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Bulk adjustment modal
  const [showBulkModal, setShowBulkModal] = useState(false)
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false)
  const [bulkReason, setBulkReason] = useState('')
  const [bulkAdjustments, setBulkAdjustments] = useState<Array<{
    productId: string
    productName: string
    currentStock: number
    newStock: string
  }>>([])
  
  // Filters
  const [movementType, setMovementType] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    if (slug) {
      fetchTenantAndData()
    }
  }, [slug])

  useEffect(() => {
    if (tenant) {
      fetchStockMovements()
    }
  }, [tenant, movementType, searchTerm, currentPage])

  const fetchTenantAndData = async () => {
    try {
      // Get tenant first
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
          
          // Get low stock products
          const lowStockResponse = await stockAPI.getLowStock(tenantData.id)
          if (lowStockResponse.data.success) {
            setLowStockProducts(lowStockResponse.data.data)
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

  const fetchStockMovements = async () => {
    if (!tenant) return

    try {
      const response = await stockAPI.getTenantMovements(tenant.id, {
        type: movementType === 'all' ? undefined : movementType,
        page: currentPage,
        limit: 20,
      })

      if (response.data.success) {
        setStockMovements(response.data.data)
      }
    } catch (err: any) {
      setError('Gagal memuat riwayat stok')
    }
  }

  const prepareBulkAdjustment = () => {
    const adjustments = lowStockProducts.map(product => ({
      productId: product.id,
      productName: product.name,
      currentStock: product.stock,
      newStock: product.minStock.toString(),
    }))
    setBulkAdjustments(adjustments)
    setShowBulkModal(true)
  }

  const handleBulkAdjustment = async () => {
    if (bulkAdjustments.length === 0) return

    setIsBulkSubmitting(true)
    setError('')

    try {
      const adjustments = bulkAdjustments
        .filter(adj => adj.newStock !== '' && parseInt(adj.newStock) !== adj.currentStock)
        .map(adj => ({
          productId: adj.productId,
          quantity: parseInt(adj.newStock),
          type: 'SET' as const,
        }))

      if (adjustments.length === 0) {
        setError('Tidak ada perubahan stok untuk disimpan')
        return
      }

      await stockAPI.bulkAdjustStock({
        adjustments,
        reason: bulkReason || 'Bulk stock adjustment',
      })

      // Reset and refresh data
      setShowBulkModal(false)
      setBulkAdjustments([])
      setBulkReason('')
      await fetchTenantAndData()
      await fetchStockMovements()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal melakukan bulk adjustment'
      setError(errorMessage)
    } finally {
      setIsBulkSubmitting(false)
    }
  }

  const updateBulkAdjustment = (index: number, newStock: string) => {
    const updated = [...bulkAdjustments]
    updated[index].newStock = newStock
    setBulkAdjustments(updated)
  }

  const getMovementBadgeColor = (type: string) => {
    switch (type) {
      case 'IN':
        return 'bg-green-100 text-green-800'
      case 'OUT':
        return 'bg-red-100 text-red-800'
      case 'ADJUSTMENT':
        return 'bg-blue-100 text-blue-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getMovementIcon = (type: string) => {
    switch (type) {
      case 'IN':
        return <TrendingUp className="h-4 w-4" />
      case 'OUT':
        return <TrendingDown className="h-4 w-4" />
      case 'ADJUSTMENT':
        return <Package className="h-4 w-4" />
      default:
        return <Package className="h-4 w-4" />
    }
  }

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data stok...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !stockMovements && lowStockProducts.length === 0) {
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Kelola Stok</h1>
            <p className="text-gray-600">
              Monitor dan kelola inventori produk
            </p>
          </div>
          <div className="flex space-x-2">
            <Link href={`/dashboard/${slug}/products`}>
              <Button variant="outline">
                <Package className="mr-2 h-4 w-4" />
                Kelola Produk
              </Button>
            </Link>
            <Dialog open={showBulkModal} onOpenChange={setShowBulkModal}>
              <DialogTrigger asChild>
                <Button
                  onClick={prepareBulkAdjustment}
                  disabled={lowStockProducts.length === 0}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Sesuaikan Stok Rendah
                </Button>
              </DialogTrigger>
            </Dialog>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-red-100 rounded-lg">
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Stok Rendah</p>
                  <p className="text-2xl font-bold text-gray-900">{lowStockProducts.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <History className="h-6 w-6 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Movement</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {stockMovements?.pagination.totalCount || 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Package className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Produk</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {lowStockProducts.length + (stockMovements?.pagination.totalCount || 0)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Low Stock Alert */}
        {lowStockProducts.length > 0 && (
          <Card className="mb-6 border-orange-200 bg-orange-50">
            <CardHeader>
              <CardTitle className="flex items-center text-orange-800">
                <AlertTriangle className="mr-2 h-5 w-5" />
                Produk Stok Rendah ({lowStockProducts.length})
              </CardTitle>
              <CardDescription className="text-orange-700">
                Produk dengan stok di bawah atau sama dengan minimum stock
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {lowStockProducts.slice(0, 6).map((product) => (
                  <div key={product.id} className="flex items-center justify-between p-3 bg-white rounded-lg border">
                    <div>
                      <p className="font-medium text-gray-900">{product.name}</p>
                      <p className="text-sm text-gray-600">
                        Stok: {product.stock} / Min: {product.minStock}
                      </p>
                      {product.sku && (
                        <p className="text-xs text-gray-500">SKU: {product.sku}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <Badge className="bg-red-100 text-red-800">
                        Rendah
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
              {lowStockProducts.length > 6 && (
                <p className="text-sm text-orange-700 mt-2">
                  Dan {lowStockProducts.length - 6} produk lainnya...
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Bulk Adjustment Modal */}
        <Dialog open={showBulkModal} onOpenChange={setShowBulkModal}>
          <DialogContent className="sm:max-w-[800px] max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Sesuaikan Stok Massal</DialogTitle>
              <DialogDescription>
                Sesuaikan stok untuk {bulkAdjustments.length} produk dengan stok rendah
              </DialogDescription>
            </DialogHeader>
            
            {error && (
              <div className="flex items-center space-x-2 text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <Label>Alasan Adjustment</Label>
                <Textarea
                  placeholder="Alasan penyesuaian stok..."
                  value={bulkReason}
                  onChange={(e) => setBulkReason(e.target.value)}
                  disabled={isBulkSubmitting}
                  rows={2}
                />
              </div>

              <div>
                <Label>Produk ({bulkAdjustments.length})</Label>
                <div className="mt-2 max-h-60 overflow-y-auto border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Produk</TableHead>
                        <TableHead>Stok Saat Ini</TableHead>
                        <TableHead>Stok Baru</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bulkAdjustments.map((adjustment, index) => (
                        <TableRow key={adjustment.productId}>
                          <TableCell>
                            <div>
                              <p className="font-medium">{adjustment.productName}</p>
                            </div>
                          </TableCell>
                          <TableCell>{adjustment.currentStock}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              value={adjustment.newStock}
                              onChange={(e) => updateBulkAdjustment(index, e.target.value)}
                              disabled={isBulkSubmitting}
                              className="w-20"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowBulkModal(false)}
                disabled={isBulkSubmitting}
              >
                Batal
              </Button>
              <Button
                onClick={handleBulkAdjustment}
                disabled={isBulkSubmitting}
              >
                {isBulkSubmitting ? 'Menyimpan...' : 'Sesuaikan Stok'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Stock Movements */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center">
                  <History className="mr-2 h-5 w-5" />
                  Riwayat Pergerakan Stok
                </CardTitle>
                <CardDescription>
                  Riwayat semua perubahan stok produk
                </CardDescription>
              </div>
              <div className="flex space-x-2">
                <Select value={movementType} onValueChange={setMovementType}>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Filter" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua</SelectItem>
                    <SelectItem value="IN">Masuk</SelectItem>
                    <SelectItem value="OUT">Keluar</SelectItem>
                    <SelectItem value="ADJUSTMENT">Penyesuaian</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!stockMovements || stockMovements.movements.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <History className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>Belum ada riwayat pergerakan stok</p>
                <p className="text-sm">Pergerakan stok akan muncul di sini</p>
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Produk</TableHead>
                      <TableHead>Jenis</TableHead>
                      <TableHead>Jumlah</TableHead>
                      <TableHead>Alasan</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stockMovements.movements.map((movement) => (
                      <TableRow key={movement.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{formatDate(movement.createdAt)}</p>
                            <p className="text-xs text-gray-500">
                              {formatDateTime(movement.createdAt)}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Link 
                            href={`/dashboard/${slug}/products`}
                            className="hover:underline"
                          >
                            <div>
                              <p className="font-medium text-blue-600 hover:text-blue-800">
                                {movement.product.name}
                              </p>
                              {movement.product.sku && (
                                <p className="text-xs text-gray-500">SKU: {movement.product.sku}</p>
                              )}
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge className={getMovementBadgeColor(movement.type)}>
                            <div className="flex items-center space-x-1">
                              {getMovementIcon(movement.type)}
                              <span>
                                {movement.type === 'IN' ? 'Masuk' : 
                                 movement.type === 'OUT' ? 'Keluar' : 'Penyesuaian'}
                              </span>
                            </div>
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className={`font-medium ${
                            movement.type === 'IN' ? 'text-green-600' : 
                            movement.type === 'OUT' ? 'text-red-600' : 'text-blue-600'
                          }`}>
                            {movement.type === 'IN' ? '+' : movement.type === 'OUT' ? '-' : '±'}
                            {movement.quantity}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-gray-600">
                            {movement.reason || '-'}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {/* Pagination */}
                {stockMovements.pagination.totalPages > 1 && (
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
                      Halaman {currentPage} dari {stockMovements.pagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(currentPage + 1)}
                      disabled={currentPage === stockMovements.pagination.totalPages}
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