'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Plus, Users, Edit, Trash2, AlertCircle, Eye, EyeOff } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { staffAPI, tenantsAPI } from '@/lib/api'
import { formatDate } from '@/lib/utils'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const staffSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  pin: z.string().regex(/^\d*$/, 'PIN hanya boleh angka').refine((val) => val.length === 0 || val.length === 6, {
    message: 'PIN harus 6 digit atau kosong untuk tidak mengubah'
  }),
  role: z.enum(['CASHIER', 'MANAGER']).optional().default('CASHIER'),
})

type StaffForm = z.infer<typeof staffSchema>

interface Staff {
  id: string
  name: string
  role: 'CASHIER' | 'MANAGER'
  createdAt: string
  updatedAt: string
}

interface StaffData {
  data: Staff[]
  limits: {
    current: number
    maximum: number | null
    planName: string
  }
}

interface Tenant {
  id: string
  name: string
  slug: string
}

export default function StaffPage() {
  const params = useParams()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [staffList, setStaffList] = useState<StaffData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [showStaffModal, setShowStaffModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null)
  const [showPin, setShowPin] = useState(false)

  const form = useForm<StaffForm>({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      name: '',
      pin: '',
      role: 'CASHIER',
    },
  })

  useEffect(() => {
    if (slug) {
      fetchTenantAndStaff()
    }
  }, [slug])

  const fetchTenantAndStaff = async () => {
    try {
      // Get tenant first
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
          
          // Get staff for this tenant
          const staffResponse = await staffAPI.getByTenant(tenantData.id)
          if (staffResponse.data.success) {
            setStaffList(staffResponse.data)
          }
        } else {
          setError('Toko tidak ditemukan')
        }
      }
    } catch (err: any) {
      setError('Gagal memuat data staff')
    } finally {
      setIsLoading(false)
    }
  }

  const onSubmit = async (data: StaffForm) => {
    if (!tenant) return

    setIsSubmitting(true)
    setError('')

    try {
      if (editingStaff) {
        // Update staff - remove empty PIN from data
        const updateData = { ...data }
        if (updateData.pin === '') {
          delete updateData.pin
        }
        await staffAPI.update(editingStaff.id, updateData)
      } else {
        // Create new staff - PIN is required for new staff
        if (data.pin === '') {
          setError('PIN wajib diisi untuk staff baru')
          return
        }
        await staffAPI.create({
          ...data,
          tenantId: tenant.id,
        })
      }

      // Reset form and refresh data
      form.reset()
      setShowStaffModal(false)
      setEditingStaff(null)
      await fetchTenantAndStaff()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal menyimpan data staff'
      setError(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEdit = (staff: Staff) => {
    setEditingStaff(staff)
    form.reset({
      name: staff.name,
      pin: '', // Don't pre-fill PIN for security
      role: staff.role,
    })
    setShowStaffModal(true)
  }

  const handleDelete = async (staff: Staff) => {
    if (!confirm(`Yakin ingin menghapus staff ${staff.name}?`)) return

    try {
      await staffAPI.delete(staff.id)
      await fetchTenantAndStaff()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal menghapus staff'
      setError(errorMessage)
    }
  }

  const handleCancelModal = () => {
    form.reset()
    setShowStaffModal(false)
    setEditingStaff(null)
    setError('')
  }

  const canAddStaff = staffList && (
    staffList.limits.maximum === null || 
    staffList.limits.current < staffList.limits.maximum
  )

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data staff...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !staffList) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <Button onClick={fetchTenantAndStaff}>Coba Lagi</Button>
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Kelola Staff</h1>
            <p className="text-gray-600">
              Tambah dan kelola staff untuk {tenant?.name}
            </p>
          </div>
          {canAddStaff && (
            <Dialog open={showStaffModal} onOpenChange={setShowStaffModal}>
              <DialogTrigger asChild>
                <Button onClick={() => {
                  setEditingStaff(null)
                  form.reset({
                    name: '',
                    pin: '',
                    role: 'CASHIER',
                  })
                }}>
                  <Plus className="mr-2 h-4 w-4" />
                  Tambah Staff
                </Button>
              </DialogTrigger>
            </Dialog>
          )}
        </div>

        {/* Plan Limits Info */}
        {staffList && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg">Batas Staff</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  <span className="font-medium">{staffList.limits.current}</span>{' '}
                  dari{' '}
                  <span className="font-medium">
                    {staffList.limits.maximum || 'Unlimited'}
                  </span>{' '}
                  staff digunakan
                </div>
                <div className="text-xs text-gray-500">
                  Paket {staffList.limits.planName}
                </div>
              </div>
              {staffList.limits.maximum && (
                <div className="mt-2">
                  <div className="bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full" 
                      style={{ 
                        width: `${(staffList.limits.current / staffList.limits.maximum) * 100}%` 
                      }}
                    ></div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}


        {/* Staff Modal Dialog */}
        <Dialog open={showStaffModal} onOpenChange={setShowStaffModal}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingStaff ? 'Edit Staff' : 'Tambah Staff Baru'}
              </DialogTitle>
              <DialogDescription>
                {editingStaff 
                  ? 'Update informasi staff' 
                  : 'Isi informasi untuk staff baru'
                }
              </DialogDescription>
            </DialogHeader>
            
            {/* Error Alert inside Modal */}
            {error && (
              <div className="flex items-center space-x-2 text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nama Lengkap</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="John Doe"
                          {...field}
                          disabled={isSubmitting}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="pin"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        PIN {editingStaff ? '(Kosongkan jika tidak diubah)' : ''}
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPin ? 'text' : 'password'}
                            placeholder="6 digit PIN"
                            maxLength={6}
                            {...field}
                            disabled={isSubmitting}
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                            onClick={() => setShowPin(!showPin)}
                          >
                            {showPin ? (
                              <EyeOff className="h-4 w-4 text-gray-400" />
                            ) : (
                              <Eye className="h-4 w-4 text-gray-400" />
                            )}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role</FormLabel>
                      <FormControl>
                        <select
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          {...field}
                          disabled={isSubmitting}
                        >
                          <option value="CASHIER">Cashier</option>
                          <option value="MANAGER">Manager</option>
                        </select>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelModal}
                    disabled={isSubmitting}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Menyimpan...' : (editingStaff ? 'Update' : 'Tambah')}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Staff List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="mr-2 h-5 w-5" />
              Daftar Staff ({staffList?.data.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {staffList?.data.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>Belum ada staff</p>
                <p className="text-sm">Tambah staff pertama untuk mulai menggunakan sistem</p>
              </div>
            ) : (
              <div className="space-y-3">
                {staffList?.data.map((staff) => (
                  <div
                    key={staff.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center">
                        <span className="text-sm font-medium text-gray-600">
                          {staff.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{staff.name}</p>
                        <p className="text-sm text-gray-600">
                          {staff.role} • Dibuat {formatDate(staff.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(staff)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(staff)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upgrade Notice */}
        {!canAddStaff && (
          <Card className="mt-6 border-orange-200 bg-orange-50">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 text-orange-600">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">
                  Anda telah mencapai batas maksimum staff untuk paket {staffList?.limits.planName}.
                  Upgrade paket untuk menambah lebih banyak staff.
                </span>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}