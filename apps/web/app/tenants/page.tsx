'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Store, Plus, Edit, AlertCircle, Building } from 'lucide-react'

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

import { tenantsAPI, authAPI } from '@/lib/api'
import { formatDate } from '@/lib/utils'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const tenantSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  slug: z.string().min(2, 'Slug minimal 2 karakter').regex(/^[a-z0-9-]+$/, 'Slug hanya boleh huruf kecil, angka, dan strip'),
  email: z.string().email('Email tidak valid').optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
})

type TenantForm = z.infer<typeof tenantSchema>

interface Tenant {
  id: string
  name: string
  slug: string
  email?: string
  phone?: string
  address?: string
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

export default function TenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [showTenantModal, setShowTenantModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null)
  const router = useRouter()

  const form = useForm<TenantForm>({
    resolver: zodResolver(tenantSchema),
    defaultValues: {
      name: '',
      slug: '',
      email: '',
      phone: '',
      address: '',
    },
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [tenantsResponse, userResponse] = await Promise.all([
        tenantsAPI.getAll(),
        authAPI.me()
      ])

      if (tenantsResponse.data.success) {
        setTenants(tenantsResponse.data.data || [])
      }

      if (userResponse.data.success) {
        setUser(userResponse.data.data)
      }
    } catch (err: any) {
      setError('Gagal memuat data toko')
    } finally {
      setIsLoading(false)
    }
  }

  // Generate slug from name
  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim()
  }

  // Watch name changes to auto-generate slug
  const watchName = form.watch('name')
  useEffect(() => {
    if (watchName && !editingTenant) {
      form.setValue('slug', generateSlug(watchName))
    }
  }, [watchName, form, editingTenant])

  const onSubmit = async (data: TenantForm) => {
    setIsSubmitting(true)
    setError('')

    try {
      if (editingTenant) {
        // Update tenant
        await tenantsAPI.update(editingTenant.id, {
          name: data.name,
          email: data.email || undefined,
          phone: data.phone || undefined,
          address: data.address || undefined,
        })
      } else {
        // Create new tenant
        await tenantsAPI.create({
          name: data.name,
          slug: data.slug,
          email: data.email || undefined,
          phone: data.phone || undefined,
          address: data.address || undefined,
        })
      }

      // Reset form and refresh data
      form.reset()
      setShowTenantModal(false)
      setEditingTenant(null)
      await fetchData()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal menyimpan data toko'
      setError(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEdit = (tenant: Tenant) => {
    setEditingTenant(tenant)
    form.reset({
      name: tenant.name,
      slug: tenant.slug,
      email: tenant.email || '',
      phone: tenant.phone || '',
      address: tenant.address || '',
    })
    setShowTenantModal(true)
  }


  const handleCancelModal = () => {
    form.reset()
    setShowTenantModal(false)
    setEditingTenant(null)
    setError('')
  }

  const canAddTenant = user?.plan && (
    user.plan.maxTenants === null || 
    tenants.length < user.plan.maxTenants
  )

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data toko...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Kelola Toko</h1>
            <p className="text-gray-600">
              Tambah dan kelola semua toko Anda
            </p>
          </div>
          {canAddTenant && (
            <Dialog open={showTenantModal} onOpenChange={setShowTenantModal}>
              <DialogTrigger asChild>
                <Button onClick={() => {
                  setEditingTenant(null)
                  form.reset({
                    name: '',
                    slug: '',
                    email: '',
                    phone: '',
                    address: '',
                  })
                }}>
                  <Plus className="mr-2 h-4 w-4" />
                  Tambah Toko
                </Button>
              </DialogTrigger>
            </Dialog>
          )}
        </div>

        {/* Plan Limits Info */}
        {user && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-lg">Batas Toko</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  <span className="font-medium">{tenants.length}</span>{' '}
                  dari{' '}
                  <span className="font-medium">
                    {user.plan?.maxTenants || 'Unlimited'}
                  </span>{' '}
                  toko digunakan
                </div>
                <div className="text-xs text-gray-500">
                  Paket {user.plan?.name}
                </div>
              </div>
              {user.plan?.maxTenants && (
                <div className="mt-2">
                  <div className="bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full" 
                      style={{ 
                        width: `${(tenants.length / user.plan.maxTenants) * 100}%` 
                      }}
                    ></div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Error Alert */}
        {error && (
          <Card className="mb-6 border-red-200 bg-red-50">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 text-red-600">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">{error}</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tenant Modal Dialog */}
        <Dialog open={showTenantModal} onOpenChange={setShowTenantModal}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>
                {editingTenant ? 'Edit Toko' : 'Tambah Toko Baru'}
              </DialogTitle>
              <DialogDescription>
                {editingTenant 
                  ? 'Update informasi toko' 
                  : 'Isi informasi untuk toko baru'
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
                      <FormLabel>Nama Toko</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Toko Serbaada"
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
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Slug Toko</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="toko-serbaada"
                          {...field}
                          disabled={isSubmitting || !!editingTenant}
                        />
                      </FormControl>
                      <FormMessage />
                      {editingTenant && (
                        <p className="text-xs text-gray-500">Slug tidak dapat diubah setelah toko dibuat</p>
                      )}
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email (Opsional)</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="toko@example.com"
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
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telepon (Opsional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="08123456789"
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
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Alamat (Opsional)</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Jl. Contoh No. 123"
                          {...field}
                          disabled={isSubmitting}
                        />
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
                    {isSubmitting ? 'Menyimpan...' : (editingTenant ? 'Update' : 'Tambah')}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Tenants List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Building className="mr-2 h-5 w-5" />
              Daftar Toko ({tenants.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {tenants.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Building className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>Belum ada toko</p>
                <p className="text-sm">Tambah toko pertama untuk mulai menggunakan sistem</p>
              </div>
            ) : (
              <div className="space-y-3">
                {tenants.map((tenant) => (
                  <div
                    key={tenant.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center">
                        <span className="text-sm font-medium text-gray-600">
                          {tenant.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{tenant.name}</p>
                        <p className="text-sm text-gray-600">
                          /{tenant.slug} • Dibuat {formatDate(tenant.createdAt)}
                        </p>
                        {(tenant.email || tenant.phone) && (
                          <p className="text-xs text-gray-500">
                            {tenant.email} {tenant.email && tenant.phone && '•'} {tenant.phone}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/dashboard/${tenant.slug}`)}
                      >
                        Buka
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(tenant)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upgrade Notice */}
        {!canAddTenant && user?.plan && user.plan.maxTenants && (
          <Card className="mt-6 border-orange-200 bg-orange-50">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 text-orange-600">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">
                  Anda telah mencapai batas maksimum toko untuk paket {user.plan.name}.{' '}
                  <Button 
                    variant="link" 
                    className="p-0 h-auto text-orange-600 underline"
                    onClick={() => router.push('/plans')}
                  >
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