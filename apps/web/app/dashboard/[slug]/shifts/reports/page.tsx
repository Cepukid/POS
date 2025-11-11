'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Clock, User, DollarSign, ShoppingBag, Calendar, FileText, Eye, Download, Filter } from 'lucide-react'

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
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { shiftsAPI, staffAPI, tenantsAPI } from '@/lib/api'
import { formatDate, formatCurrency, formatTime } from '@/lib/utils'

interface Tenant {
  id: string
  name: string
  slug: string
}

interface Staff {
  id: string
  name: string
  role: string
}

interface Shift {
  id: string
  clockIn: string
  clockOut: string | null
  shiftDate: string
  totalHours: number | null
  notes: string | null
  staff: Staff
  summary: {
    totalOrders: number
    totalRevenue: number
    totalHours: number
  }
}

export default function ShiftReportsPage() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [shifts, setShifts] = useState<Shift[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Filters
  const [selectedStaff, setSelectedStaff] = useState('all')
  const [selectedStatus, setSelectedStatus] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  useEffect(() => {
    if (slug) {
      fetchTenantAndData()
    }
  }, [slug])

  useEffect(() => {
    if (tenant) {
      fetchShifts()
    }
  }, [tenant, selectedStaff, selectedStatus, startDate, endDate, currentPage])

  const fetchTenantAndData = async () => {
    try {
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
          
          // Also fetch staff list
          try {
            const staffResponse = await staffAPI.getByTenant(tenantData.id)
            if (staffResponse.data.success && staffResponse.data.data) {
              setStaff(staffResponse.data.data)
            }
          } catch (staffError) {
            console.error('Error fetching staff:', staffError)
            setStaff([]) // Set empty array as fallback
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

  const fetchShifts = async () => {
    if (!tenant) return

    try {
      setError('')
      
      const params: any = {
        page: currentPage,
        limit: 20,
      }

      if (selectedStaff !== 'all') {
        params.staffId = selectedStaff
      }

      if (selectedStatus !== 'all') {
        params.status = selectedStatus
      }

      if (startDate) {
        params.startDate = startDate
      }

      if (endDate) {
        params.endDate = endDate
      }

      const response = await shiftsAPI.getByTenant(tenant.id, params)

      if (response.data.success) {
        setShifts(response.data.data.shifts)
        setTotalPages(response.data.data.pagination.totalPages)
        setTotalCount(response.data.data.pagination.totalCount)
      }
    } catch (err: any) {
      setError('Gagal memuat data shift')
    }
  }

  const handleViewDetails = (shiftId: string) => {
    router.push(`/dashboard/${slug}/shifts/reports/${shiftId}`)
  }

  const getShiftDuration = (clockIn: string, clockOut: string | null) => {
    if (!clockOut) return 'Sedang berlangsung'
    
    const start = new Date(clockIn)
    const end = new Date(clockOut)
    const diffMs = end.getTime() - start.getTime()
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    
    return `${diffHours}j ${diffMinutes}m`
  }

  const getShiftStatus = (clockOut: string | null) => {
    return clockOut ? 'Selesai' : 'Aktif'
  }

  const resetFilters = () => {
    setSelectedStaff('all')
    setSelectedStatus('all')
    setStartDate('')
    setEndDate('')
    setCurrentPage(1)
  }

  // Set default dates (last 7 days)
  useEffect(() => {
    const today = new Date()
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)
    
    if (!startDate) {
      setStartDate(weekAgo.toISOString().split('T')[0])
    }
    if (!endDate) {
      setEndDate(today.toISOString().split('T')[0])
    }
  }, [])

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat laporan shift...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !shifts.length) {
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Laporan Shift</h1>
            <p className="text-gray-600">
              Lihat riwayat dan detail laporan shift karyawan
            </p>
          </div>
          <div className="flex space-x-2">
            <Button onClick={() => router.push(`/dashboard/${slug}/shifts`)} variant="outline">
              <Clock className="mr-2 h-4 w-4" />
              Shift Aktif
            </Button>
            <Button onClick={fetchShifts} variant="outline">
              <FileText className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Filter className="mr-2 h-5 w-5" />
              Filter Laporan
            </CardTitle>
            <CardDescription>
              Filter shift berdasarkan staff, status, dan periode waktu
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div>
                <Label htmlFor="staff">Staff</Label>
                <Select value={selectedStaff} onValueChange={setSelectedStaff}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih staff" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Staff</SelectItem>
                    {staff && staff.length > 0 ? staff.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    )) : null}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="status">Status</Label>
                <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Status</SelectItem>
                    <SelectItem value="active">Aktif</SelectItem>
                    <SelectItem value="completed">Selesai</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="startDate">Tanggal Mulai</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div>
                <Label htmlFor="endDate">Tanggal Selesai</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>

              <div className="flex items-end">
                <Button onClick={resetFilters} variant="outline" className="w-full">
                  Reset Filter
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Shift Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center">
                <FileText className="mr-2 h-5 w-5" />
                Riwayat Shift
                <Badge variant="secondary" className="ml-2">
                  {totalCount} shift
                </Badge>
              </div>
              <div className="text-sm text-gray-500">
                Halaman {currentPage} dari {totalPages}
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {shifts.length > 0 ? (
              <div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Staff</TableHead>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Clock In</TableHead>
                      <TableHead>Clock Out</TableHead>
                      <TableHead>Durasi</TableHead>
                      <TableHead>Orders</TableHead>
                      <TableHead>Revenue</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shifts.map((shift) => (
                      <TableRow key={shift.id}>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                              <User className="w-4 h-4 text-blue-600" />
                            </div>
                            <div>
                              <p className="font-medium">{shift.staff.name}</p>
                              <Badge variant="outline" className="text-xs">
                                {shift.staff.role}
                              </Badge>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <Calendar className="w-4 h-4 text-gray-400" />
                            <span>{formatDate(shift.shiftDate)}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">
                              {formatTime(shift.clockIn)}
                            </p>
                            <p className="text-sm text-gray-500">
                              {formatDate(shift.clockIn)}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {shift.clockOut ? (
                            <div>
                              <p className="font-medium">
                                {formatTime(shift.clockOut)}
                              </p>
                              <p className="text-sm text-gray-500">
                                {formatDate(shift.clockOut)}
                              </p>
                            </div>
                          ) : (
                            <span className="text-orange-600 font-medium">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <Clock className="w-4 h-4 text-orange-500" />
                            <span className="font-medium">
                              {shift.totalHours ? 
                                `${shift.totalHours}j` : 
                                getShiftDuration(shift.clockIn, shift.clockOut)
                              }
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <ShoppingBag className="w-4 h-4 text-blue-500" />
                            <span>{shift.summary.totalOrders}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <DollarSign className="w-4 h-4 text-green-500" />
                            <span className="font-medium text-green-600">
                              {formatCurrency(shift.summary.totalRevenue)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={shift.clockOut ? 'default' : 'secondary'}>
                            {getShiftStatus(shift.clockOut)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            onClick={() => handleViewDetails(shift.id)}
                            size="sm"
                            variant="outline"
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            Detail
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <p className="text-sm text-gray-600">
                      Menampilkan {shifts.length} dari {totalCount} shift
                    </p>
                    <div className="flex space-x-2">
                      <Button
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        variant="outline"
                        size="sm"
                      >
                        Sebelumnya
                      </Button>
                      <span className="px-3 py-2 text-sm">
                        {currentPage} / {totalPages}
                      </span>
                      <Button
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                        variant="outline"
                        size="sm"
                      >
                        Selanjutnya
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <FileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Tidak ada data shift
                </h3>
                <p className="text-gray-600 mb-4">
                  Belum ada shift dalam periode yang dipilih
                </p>
                <Button onClick={resetFilters} variant="outline">
                  Reset Filter
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Error Display */}
        {error && (
          <Card className="mt-6 border-red-200 bg-red-50">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 text-red-600">
                <Clock className="w-4 h-4" />
                <span className="text-sm">{error}</span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}