'use client'

import { X, Users, DollarSign, Calendar, Star, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency, formatDate } from '@/lib/utils'

interface Plan {
  id: string
  name: string
  description?: string
  price: number
  yearlyPrice?: number
  currency: string
  billingCycle: string
  maxTenants?: number
  maxStaffPerTenant?: number
  features: string[]
  isActive: boolean
  isPopular: boolean
  createdAt: string
  stats: {
    subscribersCount: number
    monthlyRevenue: number
    yearlyRevenue: number
  }
}

interface PlanViewModalProps {
  isOpen: boolean
  plan: Plan | null
  onClose: () => void
  onEdit: () => void
}

export default function PlanViewModal({ isOpen, plan, onClose, onEdit }: PlanViewModalProps) {
  if (!isOpen || !plan) return null

  const getStatusBadge = () => {
    return plan.isActive 
      ? <Badge className="bg-green-100 text-green-800">Active</Badge>
      : <Badge className="bg-red-100 text-red-800">Inactive</Badge>
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <Card className="border-0 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 border-b">
            <div className="flex items-center space-x-2">
              <CardTitle className="flex items-center">
                {plan.name}
                {plan.isPopular && (
                  <Star className="h-4 w-4 text-yellow-500 ml-2" />
                )}
              </CardTitle>
              {getStatusBadge()}
              {plan.isPopular && (
                <Badge variant="outline" className="text-yellow-600">Popular</Badge>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>

          <CardContent className="p-6">
            {/* Description */}
            {plan.description && (
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-900 mb-2">Description</h3>
                <p className="text-gray-600">{plan.description}</p>
              </div>
            )}

            {/* Pricing Info */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3">Pricing</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 border rounded-lg">
                  <div className="flex items-center">
                    <DollarSign className="h-5 w-5 text-blue-600 mr-2" />
                    <div>
                      <p className="text-sm text-gray-600">Monthly Price</p>
                      <p className="text-lg font-bold">{formatCurrency(plan.price)}</p>
                    </div>
                  </div>
                </div>
                {plan.yearlyPrice && (
                  <div className="p-4 border rounded-lg">
                    <div className="flex items-center">
                      <Calendar className="h-5 w-5 text-green-600 mr-2" />
                      <div>
                        <p className="text-sm text-gray-600">Yearly Price</p>
                        <p className="text-lg font-bold">{formatCurrency(plan.yearlyPrice)}</p>
                        <p className="text-xs text-green-600">
                          Save {formatCurrency((plan.price * 12) - plan.yearlyPrice)} per year
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="mt-2 text-sm text-gray-500">
                Currency: {plan.currency} • Billing: {plan.billingCycle}
              </div>
            </div>

            {/* Plan Limits */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3">Plan Limits</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600">Max Stores</p>
                  <p className="font-medium">
                    {plan.maxTenants || '∞ Unlimited'}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600">Staff per Store</p>
                  <p className="font-medium">
                    {plan.maxStaffPerTenant || '∞ Unlimited'}
                  </p>
                </div>
              </div>
            </div>

            {/* Features */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3">Features</h3>
              <div className="space-y-2">
                {plan.features.map((feature, index) => (
                  <div key={index} className="flex items-center">
                    <Check className="h-4 w-4 text-green-600 mr-2 flex-shrink-0" />
                    <span className="text-sm">{feature}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Subscriber Stats */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3">Subscription Statistics</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 border rounded-lg text-center">
                  <Users className="h-6 w-6 text-blue-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold">{plan.stats.subscribersCount}</p>
                  <p className="text-sm text-gray-600">Subscribers</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <DollarSign className="h-6 w-6 text-green-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold">{formatCurrency(plan.stats.monthlyRevenue)}</p>
                  <p className="text-sm text-gray-600">Monthly Revenue</p>
                </div>
                <div className="p-4 border rounded-lg text-center">
                  <Calendar className="h-6 w-6 text-purple-600 mx-auto mb-2" />
                  <p className="text-2xl font-bold">{formatCurrency(plan.stats.yearlyRevenue)}</p>
                  <p className="text-sm text-gray-600">Yearly Revenue</p>
                </div>
              </div>
            </div>

            {/* Meta Info */}
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-900 mb-3">Plan Information</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Created:</span>
                  <span className="ml-2 font-medium">{formatDate(plan.createdAt)}</span>
                </div>
                <div>
                  <span className="text-gray-600">Plan ID:</span>
                  <span className="ml-2 font-mono text-xs">{plan.id}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-2 pt-4 border-t">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button onClick={onEdit}>
                Edit Plan
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}