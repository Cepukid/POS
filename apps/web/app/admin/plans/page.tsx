'use client'

import { useEffect, useState } from 'react'
import { 
  CreditCard,
  Search,
  Filter,
  Eye,
  Edit,
  Plus,
  Star,
  Users,
  DollarSign,
  Calendar,
  MoreVertical,
  Check,
  X
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import AdminLayout from '@/components/layout/admin-layout'

import { adminAuthAPI, adminPlansAPI } from '@/lib/admin-api'
import { formatDate, formatCurrency } from '@/lib/utils'

// Import modals dynamically to avoid SSR issues
import dynamic from 'next/dynamic'

const PlanCreateModal = dynamic(() => import('@/components/admin/plan-create-modal'), { ssr: false })
const PlanEditModal = dynamic(() => import('@/components/admin/plan-edit-modal'), { ssr: false })
const PlanViewModal = dynamic(() => import('@/components/admin/plan-view-modal'), { ssr: false })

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

interface AdminUser {
  id: string
  name: string
  email: string
  department?: string
  permissions: string[]
}

export default function AdminPlansPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Filters and pagination
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalPlans, setTotalPlans] = useState(0)
  
  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isViewModalOpen, setIsViewModalOpen] = useState(false)
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null)

  useEffect(() => {
    initializeData()
  }, [])

  useEffect(() => {
    if (admin) {
      fetchPlans()
    }
  }, [admin, searchTerm, statusFilter, currentPage])

  const initializeData = async () => {
    try {
      // Get current admin
      const adminData = localStorage.getItem('admin-user')
      if (adminData) {
        setAdmin(JSON.parse(adminData))
      }

      // Verify admin session
      const adminResponse = await adminAuthAPI.me()
      if (adminResponse.data.success) {
        setAdmin(adminResponse.data.data)
      }
    } catch (err: any) {
      setError('Failed to load admin data')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchPlans = async () => {
    if (!admin) return

    try {
      const response = await adminPlansAPI.getAll({
        page: currentPage,
        limit: 20,
        search: searchTerm || undefined,
        status: statusFilter === 'all' ? undefined : statusFilter,
      })

      if (response.data.success) {
        setPlans(response.data.data.plans)
        setTotalPages(response.data.data.pagination.totalPages)
        setTotalPlans(response.data.data.pagination.totalCount)
      }
    } catch (err: any) {
      setError('Failed to load plans')
    }
  }

  const handleTogglePlan = async (planId: string, currentStatus: boolean) => {
    try {
      await adminPlansAPI.update(planId, { isActive: !currentStatus })
      await fetchPlans()
    } catch (err: any) {
      alert('Failed to update plan status')
    }
  }

  const getStatusBadge = (plan: Plan) => {
    return plan.isActive 
      ? <Badge className="bg-green-100 text-green-800">Active</Badge>
      : <Badge className="bg-red-100 text-red-800">Inactive</Badge>
  }

  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('all')
    setCurrentPage(1)
  }

  if (isLoading) {
    return (
      <AdminLayout admin={admin || undefined}>
        <div className="p-8 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading plans...</p>
          </div>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout admin={admin || undefined}>
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Plans Management</h1>
            <p className="text-gray-600">
              Manage subscription plans and pricing
            </p>
          </div>
          <div className="flex space-x-2">
            <Button onClick={clearFilters} variant="outline">
              <Filter className="mr-2 h-4 w-4" />
              Clear Filters
            </Button>
            <Button onClick={() => setIsCreateModalOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create Plan
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <CreditCard className="h-6 w-6 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Plans</p>
                  <p className="text-2xl font-bold text-gray-900">{totalPlans}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Users className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Subscribers</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {plans.reduce((sum, p) => sum + p.stats.subscribersCount, 0)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-yellow-100 rounded-lg">
                  <DollarSign className="h-6 w-6 text-yellow-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Monthly Revenue</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(plans.reduce((sum, p) => sum + p.stats.monthlyRevenue, 0))}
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
                  <p className="text-sm font-medium text-gray-600">Yearly Revenue</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(plans.reduce((sum, p) => sum + p.stats.yearlyRevenue, 0))}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Filter Plans</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>Search</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Plan name or description..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              <div>
                <Label>Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Plans Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <CreditCard className="mr-2 h-5 w-5" />
              Subscription Plans ({totalPlans})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {plans.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <CreditCard className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No plans found</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Plan</TableHead>
                    <TableHead>Pricing</TableHead>
                    <TableHead>Limits</TableHead>
                    <TableHead>Features</TableHead>
                    <TableHead>Subscribers</TableHead>
                    <TableHead>Revenue</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {plans.map((plan) => (
                    <TableRow key={plan.id}>
                      <TableCell>
                        <div className="flex items-start">
                          <div>
                            <div className="flex items-center">
                              <p className="font-medium">{plan.name}</p>
                              {plan.isPopular && (
                                <Star className="h-4 w-4 text-yellow-500 ml-2" />
                              )}
                            </div>
                            {plan.description && (
                              <p className="text-sm text-gray-500 mt-1">{plan.description}</p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{formatCurrency(plan.price)}/mo</p>
                          {plan.yearlyPrice && (
                            <p className="text-sm text-gray-500">{formatCurrency(plan.yearlyPrice)}/yr</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p>Stores: {plan.maxTenants || '∞'}</p>
                          <p>Staff: {plan.maxStaffPerTenant || '∞'} per store</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {plan.features.slice(0, 2).map((feature, index) => (
                            <div key={index} className="flex items-center text-sm">
                              <Check className="h-3 w-3 text-green-600 mr-1" />
                              <span>{feature}</span>
                            </div>
                          ))}
                          {plan.features.length > 2 && (
                            <p className="text-xs text-gray-500">+{plan.features.length - 2} more</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{plan.stats.subscribersCount}</span>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          <p className="font-medium">{formatCurrency(plan.stats.monthlyRevenue)}/mo</p>
                          <p className="text-gray-500">{formatCurrency(plan.stats.yearlyRevenue)}/yr</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(plan)}
                        {plan.isPopular && (
                          <Badge variant="outline" className="ml-1 text-yellow-600">Popular</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => {
                                setSelectedPlan(plan)
                                setIsViewModalOpen(true)
                              }}>
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => {
                                setSelectedPlan(plan)
                                setIsEditModalOpen(true)
                              }}>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit Plan
                              </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleTogglePlan(plan.id, plan.isActive)}
                              className={plan.isActive ? "text-red-600" : "text-green-600"}
                            >
                              {plan.isActive ? (
                                <>
                                  <X className="mr-2 h-4 w-4" />
                                  Deactivate
                                </>
                              ) : (
                                <>
                                  <Check className="mr-2 h-4 w-4" />
                                  Activate
                                </>
                              )}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        
        {/* Modals */}
        <PlanCreateModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSuccess={fetchPlans}
        />
        
        <PlanEditModal
          isOpen={isEditModalOpen}
          plan={selectedPlan}
          onClose={() => {
            setIsEditModalOpen(false)
            setSelectedPlan(null)
          }}
          onSuccess={fetchPlans}
        />
        
        <PlanViewModal
          isOpen={isViewModalOpen}
          plan={selectedPlan}
          onClose={() => {
            setIsViewModalOpen(false)
            setSelectedPlan(null)
          }}
          onEdit={() => {
            setIsViewModalOpen(false)
            setIsEditModalOpen(true)
          }}
        />
      </div>
    </AdminLayout>
  )
}