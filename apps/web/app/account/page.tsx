'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { User, Mail, Shield, CreditCard, AlertCircle, Check } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Separator } from '@/components/ui/separator'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { authAPI } from '@/lib/api'
import { formatRupiah, formatDate } from '@/lib/utils'
import { logout } from '@/lib/auth'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const profileSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().email('Email tidak valid'),
})

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Password lama wajib diisi'),
  newPassword: z.string().min(6, 'Password minimal 6 karakter'),
  confirmPassword: z.string().min(6, 'Konfirmasi password minimal 6 karakter'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Password tidak sama",
  path: ["confirmPassword"],
})

type ProfileForm = z.infer<typeof profileSchema>
type PasswordForm = z.infer<typeof passwordSchema>

interface User {
  id: string
  name: string
  email: string
  planId: string | null
  plan?: {
    id: string
    name: string
    price: number
    maxTenants: number | null
    maxStaffPerTenant: number | null
  }
  subscriptionStatus: string
  subscriptionEndsAt: string | null
  trialEndsAt: string | null
  createdAt: string
}

export default function AccountPage() {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const router = useRouter()

  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: '',
      email: '',
    },
  })

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  useEffect(() => {
    fetchUserData()
  }, [])

  const fetchUserData = async () => {
    try {
      const response = await authAPI.me()
      
      if (response.data.success) {
        const userData = response.data.data
        setUser(userData)
        profileForm.reset({
          name: userData.name,
          email: userData.email,
        })
      }
    } catch (err: any) {
      setError('Gagal memuat data akun')
    } finally {
      setIsLoading(false)
    }
  }

  const onUpdateProfile = async (data: ProfileForm) => {
    setIsUpdatingProfile(true)
    setError('')
    setSuccess('')

    try {
      // Simulate API call - implement actual update endpoint
      setTimeout(() => {
        setSuccess('Profil berhasil diperbarui')
        setIsUpdatingProfile(false)
      }, 1000)
    } catch (err: any) {
      setError('Gagal memperbarui profil')
      setIsUpdatingProfile(false)
    }
  }

  const onChangePassword = async (data: PasswordForm) => {
    setIsChangingPassword(true)
    setError('')
    setSuccess('')

    try {
      // Simulate API call - implement actual password change endpoint
      setTimeout(() => {
        setSuccess('Password berhasil diubah')
        passwordForm.reset()
        setIsChangingPassword(false)
      }, 1000)
    } catch (err: any) {
      setError('Gagal mengubah password')
      setIsChangingPassword(false)
    }
  }

  const handleLogout = () => {
    if (confirm('Yakin ingin logout?')) {
      logout()
    }
  }

  const getSubscriptionStatus = () => {
    if (!user) return { text: 'Tidak ada', color: 'text-gray-600' }
    
    switch (user.subscriptionStatus) {
      case 'ACTIVE':
        return { text: 'Aktif', color: 'text-green-600' }
      case 'TRIAL':
        return { text: 'Trial', color: 'text-orange-600' }
      case 'EXPIRED':
        return { text: 'Kedaluwarsa', color: 'text-red-600' }
      case 'CANCELLED':
        return { text: 'Dibatalkan', color: 'text-gray-600' }
      default:
        return { text: 'Tidak aktif', color: 'text-red-600' }
    }
  }

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data akun...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const status = getSubscriptionStatus()

  return (
    <DashboardLayout>
      <div className="p-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Pengaturan Akun</h1>
          <p className="text-gray-600">
            Kelola profil, keamanan, dan pengaturan akun Anda
          </p>
        </div>

        {/* Success/Error Messages */}
        {(error || success) && (
          <Card className={`mb-6 ${error ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}`}>
            <CardContent className="p-4">
              <div className={`flex items-center space-x-2 ${error ? 'text-red-600' : 'text-green-600'}`}>
                {error ? <AlertCircle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                <span className="text-sm">{error || success}</span>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Account Info */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <User className="mr-2 h-5 w-5" />
                  Informasi Akun
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="h-12 w-12 bg-blue-100 rounded-full flex items-center justify-center">
                      <span className="text-lg font-medium text-blue-600">
                        {user?.name?.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{user?.name}</p>
                      <p className="text-sm text-gray-600">{user?.email}</p>
                    </div>
                  </div>
                  
                  <Separator />
                  
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">ID Akun:</span>
                      <span className="font-mono text-xs">{user?.id}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Bergabung:</span>
                      <span className="font-medium">{user?.createdAt ? formatDate(user.createdAt) : '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Status:</span>
                      <span className={`font-medium ${status.color}`}>{status.text}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Subscription Info */}
            <Card className="mt-6">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <CreditCard className="mr-2 h-5 w-5" />
                  Paket Langganan
                </CardTitle>
              </CardHeader>
              <CardContent>
                {user?.plan ? (
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Paket:</span>
                      <span className="font-semibold">{user.plan.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Harga:</span>
                      <span className="font-medium">{formatRupiah(user.plan.price)}/bulan</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Max Toko:</span>
                      <span className="font-medium">{user.plan.maxTenants || 'Unlimited'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Max Staff:</span>
                      <span className="font-medium">{user.plan.maxStaffPerTenant || 'Unlimited'}</span>
                    </div>
                    {user.subscriptionEndsAt && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Berakhir:</span>
                        <span className="font-medium">{formatDate(user.subscriptionEndsAt)}</span>
                      </div>
                    )}
                    {user.trialEndsAt && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Trial Berakhir:</span>
                        <span className="font-medium">{formatDate(user.trialEndsAt)}</span>
                      </div>
                    )}
                    
                    <Button 
                      className="w-full mt-4" 
                      variant="outline"
                      onClick={() => router.push('/plans')}
                    >
                      Kelola Paket
                    </Button>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <p className="text-gray-600 mb-4">Tidak ada paket aktif</p>
                    <Button onClick={() => router.push('/plans')}>
                      Pilih Paket
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Forms */}
          <div className="lg:col-span-2 space-y-6">
            {/* Profile Form */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Mail className="mr-2 h-5 w-5" />
                  Edit Profil
                </CardTitle>
                <CardDescription>
                  Perbarui nama dan email Anda
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...profileForm}>
                  <form onSubmit={profileForm.handleSubmit(onUpdateProfile)} className="space-y-4">
                    <FormField
                      control={profileForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nama Lengkap</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="John Doe"
                              {...field}
                              disabled={isUpdatingProfile}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={profileForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder="john@example.com"
                              {...field}
                              disabled={isUpdatingProfile}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button type="submit" disabled={isUpdatingProfile}>
                      {isUpdatingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>

            {/* Password Change Form */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Shield className="mr-2 h-5 w-5" />
                  Ubah Password
                </CardTitle>
                <CardDescription>
                  Pastikan akun Anda tetap aman dengan password yang kuat
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Form {...passwordForm}>
                  <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
                    <FormField
                      control={passwordForm.control}
                      name="currentPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password Lama</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="Masukkan password lama"
                              {...field}
                              disabled={isChangingPassword}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={passwordForm.control}
                      name="newPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Password Baru</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="Masukkan password baru"
                              {...field}
                              disabled={isChangingPassword}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={passwordForm.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Konfirmasi Password Baru</FormLabel>
                          <FormControl>
                            <Input
                              type="password"
                              placeholder="Ulangi password baru"
                              {...field}
                              disabled={isChangingPassword}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button type="submit" disabled={isChangingPassword}>
                      {isChangingPassword ? 'Mengubah...' : 'Ubah Password'}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>

            {/* Danger Zone */}
            <Card className="border-red-200">
              <CardHeader>
                <CardTitle className="text-red-600">Zona Berbahaya</CardTitle>
                <CardDescription>
                  Tindakan yang tidak dapat dibatalkan
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-gray-900">Logout dari semua perangkat</h3>
                    <p className="text-sm text-gray-600">
                      Keluar dari akun ini di semua perangkat
                    </p>
                  </div>
                  <Button variant="destructive" onClick={handleLogout}>
                    Logout
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}