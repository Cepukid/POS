'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Clock, User, DollarSign, ShoppingBag, Calendar, Activity, AlertCircle, CheckCircle, FileText } from 'lucide-react'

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

interface ActiveShift {
  id: string
  clockIn: string
  shiftDate: string
  staff: Staff
  summary: {
    totalOrders: number
    totalRevenue: number
    currentHours: number
  }
}

interface ShiftSummary {
  totalShifts: number
  activeShifts: number
  completedShifts: number
  totalHours: number
}

export default function ShiftsPage() {
  const params = useParams()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [activeShifts, setActiveShifts] = useState<ActiveShift[]>([])
  const [shiftSummary, setShiftSummary] = useState<ShiftSummary | null>(null)
  const [staff, setStaff] = useState<Staff[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedPeriod, setSelectedPeriod] = useState('today')
  const [refreshInterval, setRefreshInterval] = useState<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (slug) {
      fetchTenantAndData()
    }
  }, [slug])

  useEffect(() => {
    if (tenant) {
      fetchShiftData()
      
      // Auto refresh every 30 seconds
      const interval = setInterval(fetchShiftData, 30000)
      setRefreshInterval(interval)
      
      return () => {
        if (interval) clearInterval(interval)
      }
    }
  }, [tenant, selectedPeriod])

  const fetchTenantAndData = async () => {
    try {
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
          
          // Also fetch staff list
          const staffResponse = await staffAPI.getByTenant(tenantData.id)
          if (staffResponse.data.success) {
            setStaff(staffResponse.data.data.staff)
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

  const fetchShiftData = async () => {
    if (!tenant) return

    try {
      setError('')
      
      // Fetch active shifts and summary in parallel
      const [activeShiftsRes, summaryRes] = await Promise.all([
        shiftsAPI.getActiveShifts(tenant.id),
        shiftsAPI.getSummary(tenant.id, selectedPeriod)
      ])

      if (activeShiftsRes.data.success) {
        setActiveShifts(activeShiftsRes.data.data.activeShifts)
      }

      if (summaryRes.data.success) {
        setShiftSummary(summaryRes.data.data)
      }
    } catch (err: any) {
      setError('Gagal memuat data shift')
    }
  }

  const handleCloseShift = async (shiftId: string, staffName: string) => {
    if (!confirm(`Tutup shift untuk ${staffName}?`)) return

    try {
      const response = await shiftsAPI.closeShift(shiftId, {
        notes: `Shift ditutup oleh admin pada ${new Date().toLocaleString()}`
      })

      if (response.data.success) {
        // Refresh data after closing shift
        fetchShiftData()
        alert(`Shift ${staffName} berhasil ditutup`)
      }
    } catch (err: any) {
      alert('Gagal menutup shift')
    }
  }

  const getPeriodLabel = (period: string) => {
    switch (period) {
      case 'today': return 'Hari Ini'
      case 'week': return '7 Hari Terakhir'
      case 'month': return '30 Hari Terakhir'
      default: return period
    }
  }

  const getShiftDuration = (clockIn: string) => {
    const start = new Date(clockIn)
    const now = new Date()
    const diffMs = now.getTime() - start.getTime()
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    
    return `${diffHours}j ${diffMinutes}m`
  }

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data shift...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !activeShifts.length && !shiftSummary) {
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Shift Monitoring</h1>
            <p className="text-gray-600">
              Monitor shift staff aktif dan kelola jam kerja karyawan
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
              </SelectContent>
            </Select>
            <Button onClick={fetchShiftData} variant="outline">
              <Activity className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={() => window.location.href = `/dashboard/${slug}/shifts/reports`} variant="default">
              <FileText className="mr-2 h-4 w-4" />
              History Shift
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        {shiftSummary && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <Activity className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Shift Aktif</p>
                    <p className="text-2xl font-bold text-green-600">
                      {shiftSummary.activeShifts}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <CheckCircle className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Shift Selesai</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {shiftSummary.completedShifts}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-orange-100 rounded-lg">
                    <Clock className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Jam Kerja</p>
                    <p className="text-2xl font-bold text-orange-600">
                      {Math.round(shiftSummary.totalHours * 10) / 10}j
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-purple-100 rounded-lg">
                    <Calendar className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Shift</p>
                    <p className="text-2xl font-bold text-purple-600">
                      {shiftSummary.totalShifts}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Active Shifts */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center">
                <Activity className="mr-2 h-5 w-5 text-green-600" />
                Shift Aktif
                <Badge variant="secondary" className="ml-2">
                  {activeShifts.length} aktif
                </Badge>
              </div>
              <div className="text-sm text-gray-500">
                Update otomatis setiap 30 detik
              </div>
            </CardTitle>
            <CardDescription>
              Staff yang sedang dalam shift aktif - belum clock out
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activeShifts.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Clock In</TableHead>
                    <TableHead>Durasi</TableHead>
                    <TableHead>Orders</TableHead>
                    <TableHead>Revenue</TableHead>
                    <TableHead>Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeShifts.map((shift) => (
                    <TableRow key={shift.id}>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                            <User className="w-4 h-4 text-green-600" />
                          </div>
                          <div>
                            <p className="font-medium">{shift.staff.name}</p>
                            <p className="text-sm text-gray-500">
                              {formatDate(shift.shiftDate)}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={shift.staff.role === 'MANAGER' ? 'default' : 'secondary'}>
                          {shift.staff.role}
                        </Badge>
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
                        <div className="flex items-center space-x-2">
                          <Clock className="w-4 h-4 text-orange-500" />
                          <span className="font-medium">
                            {getShiftDuration(shift.clockIn)}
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
                        <Button
                          onClick={() => handleCloseShift(shift.id, shift.staff.name)}
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:text-red-800 hover:bg-red-50"
                        >
                          Tutup Shift
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12">
                <AlertCircle className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Tidak ada shift aktif
                </h3>
                <p className="text-gray-600 mb-4">
                  Belum ada staff yang sedang dalam shift aktif saat ini
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Error Display */}
        {error && (
          <Card className="mt-6 border-red-200 bg-red-50">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 text-red-600">
                <AlertCircle className="w-4 h-4" />
                <span className="text-sm">{error}</span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}