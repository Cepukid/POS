'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CreditCard, Check, AlertCircle, ArrowRight } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { plansAPI, authAPI } from '@/lib/api'
import { formatRupiah } from '@/lib/utils'

interface Plan {
  id: string
  name: string
  price: number
  maxTenants: number | null
  maxStaffPerTenant: number | null
  features: string[]
  isPopular: boolean
}

interface User {
  id: string
  name: string
  email: string
  planId: string | null
  subscriptionStatus: string
  subscriptionEndsAt: string | null
  plan?: Plan
}

export default function PlansPage() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [isUpgrading, setIsUpgrading] = useState('')
  const router = useRouter()

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [plansResponse, userResponse] = await Promise.all([
        plansAPI.getAll(),
        authAPI.me()
      ])
      
      if (plansResponse.data.success) {
        setPlans(plansResponse.data.data)
      }
      
      if (userResponse.data.success) {
        setUser(userResponse.data.data)
      }
    } catch (err: any) {
setError('Gagal memuat data paket')
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpgrade = async (planId: string) => {
    setIsUpgrading(planId)
    setError('')
    
    // Simulasi upgrade - nanti bisa integrasi dengan payment gateway
    setTimeout(() => {
      alert(`Fitur upgrade ke paket ini akan segera hadir! 
      
Untuk saat ini, silakan hubungi tim support untuk upgrade paket langganan Anda.`)
      setIsUpgrading('')
    }, 1000)
  }

  const getPlanStatus = (plan: Plan) => {
    if (!user) return 'available'
    
    if (user.planId === plan.id) {
      if (user.subscriptionStatus === 'ACTIVE') return 'current'
      if (user.subscriptionStatus === 'TRIAL') return 'trial'
      return 'expired'
    }
    
    // Check if it's an upgrade or downgrade
    if (user.plan) {
      if (plan.price > user.plan.price) return 'upgrade'
      if (plan.price < user.plan.price) return 'downgrade'
    }
    
    return 'available'
  }

  const getStatusBadge = (plan: Plan) => {
    const status = getPlanStatus(plan)
    
    switch (status) {
      case 'current':
        return (
          <div className="flex items-center space-x-1 text-green-600 bg-green-50 px-2 py-1 rounded-full text-xs font-medium">
            <Check className="h-3 w-3" />
            <span>Paket Aktif</span>
          </div>
        )
      case 'trial':
        return (
          <div className="flex items-center space-x-1 text-orange-600 bg-orange-50 px-2 py-1 rounded-full text-xs font-medium">
            <AlertCircle className="h-3 w-3" />
            <span>Trial</span>
          </div>
        )
      case 'upgrade':
        return (
          <div className="flex items-center space-x-1 text-blue-600 bg-blue-50 px-2 py-1 rounded-full text-xs font-medium">
            <ArrowRight className="h-3 w-3" />
            <span>Upgrade</span>
          </div>
        )
      default:
        return null
    }
  }

  const getButtonText = (plan: Plan) => {
    const status = getPlanStatus(plan)
    
    switch (status) {
      case 'current':
        return 'Paket Saat Ini'
      case 'trial':
        return 'Aktivasi Paket'
      case 'upgrade':
        return 'Upgrade'
      case 'downgrade':
        return 'Turunkan Paket'
      default:
        return 'Pilih Paket'
    }
  }

  const isButtonDisabled = (plan: Plan) => {
    const status = getPlanStatus(plan)
    return status === 'current' || isUpgrading === plan.id
  }

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat paket langganan...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-6">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Paket Langganan</h1>
          <p className="text-gray-600">
            Kelola paket langganan Anda dan lihat fitur yang tersedia
          </p>
        </div>

        {/* Current Plan Info */}
        {user && user.plan && (
          <Card className="mb-8 border-blue-200 bg-blue-50">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <CreditCard className="h-5 w-5 text-blue-600" />
                <span>Paket Saat Ini: {user.plan.name}</span>
              </CardTitle>
              <CardDescription>
                Status: {user.subscriptionStatus === 'ACTIVE' ? 'Aktif' : 
                        user.subscriptionStatus === 'TRIAL' ? 'Trial' : 'Tidak Aktif'}
                {user.subscriptionEndsAt && (
                  <span className="ml-2">
                    • Berlaku hingga: {new Date(user.subscriptionEndsAt).toLocaleDateString('id-ID')}
                  </span>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Harga</p>
                  <p className="font-semibold">{formatRupiah(user.plan.price)}/bulan</p>
                </div>
                <div>
                  <p className="text-gray-600">Max Toko</p>
                  <p className="font-semibold">{user.plan.maxTenants || 'Unlimited'}</p>
                </div>
                <div>
                  <p className="text-gray-600">Max Staff/Toko</p>
                  <p className="font-semibold">{user.plan.maxStaffPerTenant || 'Unlimited'}</p>
                </div>
              </div>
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

        {/* Plans Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <Card 
              key={plan.id} 
              className={`relative ${
                plan.isPopular ? 'ring-2 ring-blue-500 shadow-lg' : ''
              } ${
                getPlanStatus(plan) === 'current' ? 'border-green-500 bg-green-50/30' : ''
              }`}
            >
              {plan.isPopular && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-medium">
                    Paling Populer
                  </span>
                </div>
              )}
              
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-xl">{plan.name}</CardTitle>
                    <CardDescription className="mt-2">
                      <span className="text-2xl font-bold text-gray-900">
                        {formatRupiah(plan.price)}
                      </span>
                      <span className="text-gray-600">/bulan</span>
                    </CardDescription>
                  </div>
                  {getStatusBadge(plan)}
                </div>
              </CardHeader>
              
              <CardContent>
                <div className="space-y-4">
                  {/* Limits */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Max Toko</span>
                      <span className="font-medium">
                        {plan.maxTenants || 'Unlimited'}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Max Staff/Toko</span>
                      <span className="font-medium">
                        {plan.maxStaffPerTenant || 'Unlimited'}
                      </span>
                    </div>
                  </div>
                  
                  {/* Features */}
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-gray-900">Fitur:</p>
                    <ul className="space-y-1">
                      {plan.features.map((feature, index) => (
                        <li key={index} className="flex items-center space-x-2 text-sm text-gray-600">
                          <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  
                  {/* Action Button */}
                  <Button
                    className="w-full mt-6"
                    variant={getPlanStatus(plan) === 'current' ? 'outline' : 'default'}
                    disabled={isButtonDisabled(plan)}
                    onClick={() => handleUpgrade(plan.id)}
                  >
                    {isUpgrading === plan.id ? 'Memproses...' : getButtonText(plan)}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Contact Info */}
        <Card className="mt-8 bg-gray-50">
          <CardContent className="p-6 text-center">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Butuh Bantuan?
            </h3>
            <p className="text-gray-600 mb-4">
              Tim support kami siap membantu Anda memilih paket yang tepat atau melakukan upgrade
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button variant="outline">
                WhatsApp: +62 812-3456-7890
              </Button>
              <Button variant="outline">
                Email: support@possip.id
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}