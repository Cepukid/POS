'use client'

import { useState, useEffect } from 'react'
import { X, Save, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'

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
}

interface PlanEditModalProps {
  isOpen: boolean
  plan: Plan | null
  onClose: () => void
  onSuccess: () => void
}

interface PlanFormData {
  name: string
  description: string
  price: number
  yearlyPrice?: number
  currency: string
  billingCycle: string
  maxTenants?: number
  maxStaffPerTenant?: number
  features: string[]
  isActive: boolean
  isPopular: boolean
}

export default function PlanEditModal({ isOpen, plan, onClose, onSuccess }: PlanEditModalProps) {
  const [formData, setFormData] = useState<PlanFormData>({
    name: '',
    description: '',
    price: 0,
    yearlyPrice: undefined,
    currency: 'IDR',
    billingCycle: 'MONTHLY',
    maxTenants: undefined,
    maxStaffPerTenant: undefined,
    features: [],
    isActive: true,
    isPopular: false,
  })

  const [featureInput, setFeatureInput] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (plan && isOpen) {
      setFormData({
        name: plan.name,
        description: plan.description || '',
        price: plan.price,
        yearlyPrice: plan.yearlyPrice,
        currency: plan.currency,
        billingCycle: plan.billingCycle,
        maxTenants: plan.maxTenants,
        maxStaffPerTenant: plan.maxStaffPerTenant,
        features: plan.features || [],
        isActive: plan.isActive,
        isPopular: plan.isPopular,
      })
    }
  }, [plan, isOpen])

  const handleInputChange = (field: keyof PlanFormData, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }))
  }

  const addFeature = () => {
    if (featureInput.trim() && !formData.features.includes(featureInput.trim())) {
      setFormData(prev => ({
        ...prev,
        features: [...prev.features, featureInput.trim()],
      }))
      setFeatureInput('')
    }
  }

  const removeFeature = (index: number) => {
    setFormData(prev => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index),
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!plan) return

    setIsSubmitting(true)
    setError('')

    try {
      // Validation
      if (!formData.name.trim()) {
        throw new Error('Plan name is required')
      }
      if (formData.price <= 0) {
        throw new Error('Price must be greater than 0')
      }
      if (formData.features.length === 0) {
        throw new Error('At least one feature is required')
      }

      // Import the API function dynamically to avoid SSR issues
      const { adminPlansAPI } = await import('@/lib/admin-api')
      
      const response = await adminPlansAPI.update(plan.id, {
        name: formData.name,
        description: formData.description,
        price: formData.price,
        yearlyPrice: formData.yearlyPrice,
        currency: formData.currency,
        billingCycle: formData.billingCycle,
        maxTenants: formData.maxTenants,
        maxStaffPerTenant: formData.maxStaffPerTenant,
        features: formData.features,
        isActive: formData.isActive,
        isPopular: formData.isPopular,
      })

      if (response.data.success) {
        onSuccess()
        handleClose()
      } else {
        throw new Error(response.data.error || 'Failed to update plan')
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update plan')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    setError('')
    setFeatureInput('')
    onClose()
  }

  if (!isOpen || !plan) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <Card className="border-0 shadow-none">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 border-b">
            <CardTitle>Edit Plan: {plan.name}</CardTitle>
            <Button variant="ghost" size="sm" onClick={handleClose}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>

          <CardContent className="p-6">
            {error && (
              <Alert className="mb-4" variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Plan Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="e.g., Professional"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="currency">Currency</Label>
                  <Select
                    value={formData.currency}
                    onValueChange={(value) => handleInputChange('currency', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IDR">IDR (Rupiah)</SelectItem>
                      <SelectItem value="USD">USD (Dollar)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Describe what this plan offers..."
                  rows={3}
                />
              </div>

              {/* Pricing */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="price">Monthly Price *</Label>
                  <Input
                    id="price"
                    type="number"
                    value={formData.price}
                    onChange={(e) => handleInputChange('price', Number(e.target.value))}
                    placeholder="99000"
                    min="0"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="yearlyPrice">Yearly Price (Optional)</Label>
                  <Input
                    id="yearlyPrice"
                    type="number"
                    value={formData.yearlyPrice || ''}
                    onChange={(e) => handleInputChange('yearlyPrice', e.target.value ? Number(e.target.value) : undefined)}
                    placeholder="990000"
                    min="0"
                  />
                </div>
                <div>
                  <Label htmlFor="billingCycle">Billing Cycle</Label>
                  <Select
                    value={formData.billingCycle}
                    onValueChange={(value) => handleInputChange('billingCycle', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MONTHLY">Monthly</SelectItem>
                      <SelectItem value="YEARLY">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Limits */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="maxTenants">Max Stores (Optional)</Label>
                  <Input
                    id="maxTenants"
                    type="number"
                    value={formData.maxTenants || ''}
                    onChange={(e) => handleInputChange('maxTenants', e.target.value ? Number(e.target.value) : undefined)}
                    placeholder="Unlimited if empty"
                    min="1"
                  />
                </div>
                <div>
                  <Label htmlFor="maxStaffPerTenant">Max Staff per Store (Optional)</Label>
                  <Input
                    id="maxStaffPerTenant"
                    type="number"
                    value={formData.maxStaffPerTenant || ''}
                    onChange={(e) => handleInputChange('maxStaffPerTenant', e.target.value ? Number(e.target.value) : undefined)}
                    placeholder="Unlimited if empty"
                    min="1"
                  />
                </div>
              </div>

              {/* Features */}
              <div>
                <Label>Features *</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    value={featureInput}
                    onChange={(e) => setFeatureInput(e.target.value)}
                    placeholder="Add a feature..."
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addFeature()
                      }
                    }}
                  />
                  <Button type="button" onClick={addFeature} variant="outline">
                    Add
                  </Button>
                </div>
                
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.features.map((feature, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded-md text-sm"
                    >
                      {feature}
                      <button
                        type="button"
                        onClick={() => removeFeature(index)}
                        className="hover:bg-blue-200 rounded-full p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Status Toggles */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Active Plan</Label>
                    <p className="text-sm text-gray-500">Users can subscribe to this plan</p>
                  </div>
                  <Switch
                    checked={formData.isActive}
                    onCheckedChange={(checked) => handleInputChange('isActive', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label>Mark as Popular Plan</Label>
                    <p className="text-sm text-gray-500">This plan will be highlighted to users</p>
                  </div>
                  <Switch
                    checked={formData.isPopular}
                    onCheckedChange={(checked) => handleInputChange('isPopular', checked)}
                  />
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button type="button" variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Update Plan
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}