'use client'

import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Store, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'

import { authAPI, plansAPI } from '@/lib/api'
import { setAuthToken, setUser } from '@/lib/auth'
import { formatRupiah } from '@/lib/utils'

const registerSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  tenantName: z.string().min(2, 'Nama toko minimal 2 karakter'),
  tenantSlug: z.string()
    .min(2, 'Slug minimal 2 karakter')
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh huruf kecil, angka, dan tanda strip'),
})

type RegisterForm = z.infer<typeof registerSchema>

interface Plan {
  id: string
  name: string
  price: number
  yearlyPrice?: number
  description?: string
  maxTenants?: number
  maxStaffPerTenant?: number
  features: string[]
}

export default function RegisterPage() {
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [plans, setPlans] = useState<Plan[]>([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [selectedPlan, setSelectedPlan] = useState('')
  const router = useRouter()

  const form = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: '',
      password: '',
      name: '',
      tenantName: '',
      tenantSlug: '',
    },
  })

  // Fetch plans on component mount
  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const response = await plansAPI.getAll()
        if (response.data.success) {
          const plansData = response.data.data
          setPlans(plansData)
          // Set first plan as default
          if (plansData.length > 0) {
            setSelectedPlan(plansData[0].id)
          }
        }
      } catch (err) {
        console.error('Failed to fetch plans:', err)
      } finally {
        setPlansLoading(false)
      }
    }

    fetchPlans()
  }, [])

  // Auto generate slug from tenant name
  useEffect(() => {
    const subscription = form.watch((value, { name }) => {
      if (name === 'tenantName' && value.tenantName) {
        const slug = value.tenantName
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
          .substring(0, 30)
        
        form.setValue('tenantSlug', slug)
      }
    })
    
    return () => subscription.unsubscribe()
  }, [form])

  const onSubmit = async (data: RegisterForm) => {
    setIsLoading(true)
    setError('')

    try {
      const registerData = {
        ...data,
        planId: selectedPlan,
      }

      const response = await authAPI.register(registerData)
      
      if (response.data.success) {
        const { user, token } = response.data.data
        
        // Store auth data
        setAuthToken(token)
        setUser(user)

        // Redirect to first tenant dashboard
        if (user.tenants?.length > 0) {
          router.push(`/dashboard/${user.tenants[0].slug}`)
        } else {
          router.push('/dashboard')
        }
      } else {
        setError('Pendaftaran gagal. Silakan coba lagi.')
      }
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Terjadi kesalahan. Silakan coba lagi.'
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center space-x-2 mb-6">
            <Store className="h-8 w-8 text-blue-600" />
            <span className="text-2xl font-bold text-gray-900">POS SIP</span>
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Mulai Gratis 14 Hari
          </h1>
          <p className="text-gray-600">
            Pilih paket yang sesuai dan mulai kelola bisnis Anda hari ini
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8 items-start">
          {/* Plan Selection */}
          <div>
            <h2 className="text-xl font-semibold mb-4">Pilih Paket Berlangganan</h2>
            {plansLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader className="pb-3">
                      <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                      <div className="h-6 bg-gray-200 rounded w-1/2"></div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="h-3 bg-gray-200 rounded w-full mb-3"></div>
                      <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {plans.map((plan) => (
                <Card 
                  key={plan.id} 
                  className={`relative cursor-pointer transition-all ${
                    selectedPlan === plan.id 
                      ? 'border-blue-500 border-2 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedPlan(plan.id)}
                >
                  {plan.name === 'Business' && (
                    <div className="absolute -top-3 left-4">
                      <span className="bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-medium">
                        Paling Populer
                      </span>
                    </div>
                  )}
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">{plan.name}</CardTitle>
                        <div className="text-2xl font-bold text-blue-600">
                          {formatRupiah(plan.price)}
                          <span className="text-sm font-normal text-gray-600">/bulan</span>
                        </div>
                      </div>
                      <div className="w-4 h-4 border-2 border-blue-500 rounded-full flex items-center justify-center">
                        {selectedPlan === plan.id && (
                          <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        )}
                      </div>
                    </div>
                    <CardDescription>{plan.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-1 mb-3 text-sm text-gray-600">
                      <div>Max {plan.maxTenants || 'Unlimited'} toko</div>
                      <div>Max {plan.maxStaffPerTenant || 'Unlimited'} staff per toko</div>
                    </div>
                    <ul className="space-y-1">
                      {Array.isArray(plan.features) ? plan.features.map((feature) => (
                        <li key={feature} className="flex items-center text-sm">
                          <CheckCircle className="h-3 w-3 text-green-500 mr-2" />
                          {feature}
                        </li>
                      )) : (
                        <li className="text-sm text-gray-500">Fitur akan segera diumumkan</li>
                      )}
                    </ul>
                  </CardContent>
                </Card>
                ))}
              </div>
            )}
          </div>

          {/* Registration Form */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Buat Akun Baru</CardTitle>
                <CardDescription>
                  Isi informasi di bawah untuk memulai trial gratis 14 hari
                </CardDescription>
              </CardHeader>
              <CardContent>
                {error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md flex items-center space-x-2 text-red-600">
                    <AlertCircle className="h-4 w-4" />
                    <span className="text-sm">{error}</span>
                  </div>
                )}

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    {/* Personal Info */}
                    <div className="space-y-4">
                      <h3 className="font-medium text-gray-900">Informasi Pribadi</h3>
                      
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
                                disabled={isLoading}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                              <Input
                                type="email"
                                placeholder="john@email.com"
                                {...field}
                                disabled={isLoading}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="password"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Password</FormLabel>
                            <FormControl>
                              <Input
                                type="password"
                                placeholder="Minimal 6 karakter"
                                {...field}
                                disabled={isLoading}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Business Info */}
                    <div className="space-y-4 pt-4 border-t">
                      <h3 className="font-medium text-gray-900">Informasi Toko</h3>
                      
                      <FormField
                        control={form.control}
                        name="tenantName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nama Toko</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="Coffee Shop Saya"
                                {...field}
                                disabled={isLoading}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="tenantSlug"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>URL Toko</FormLabel>
                            <FormControl>
                              <div className="flex">
                                <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">
                                  possip.id/
                                </span>
                                <Input
                                  className="rounded-l-none"
                                  placeholder="coffee-shop-saya"
                                  {...field}
                                  disabled={isLoading}
                                />
                              </div>
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <Button
                      type="submit"
                      className="w-full"
                      disabled={isLoading}
                      size="lg"
                    >
                      {isLoading ? 'Memproses...' : 'Mulai Trial Gratis'}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </form>
                </Form>

                <div className="mt-6 text-center">
                  <p className="text-sm text-gray-600">
                    Sudah punya akun?{' '}
                    <Link href="/login" className="text-blue-600 hover:underline font-medium">
                      Masuk di sini
                    </Link>
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}