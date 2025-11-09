'use client'

import { useEffect, useState } from 'react'
import { 
  Users, 
  Search, 
  Filter, 
  Eye, 
  Edit,
  UserX,
  RotateCcw,
  Plus,
  TrendingUp,
  DollarSign,
  Building,
  Calendar,
  MoreVertical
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

import { adminUsersAPI, adminAuthAPI } from '@/lib/admin-api'
import { formatDate, formatCurrency } from '@/lib/utils'

interface User {
  id: string
  email: string
  name: string
  isActive: boolean
  subscriptionStatus: string
  trialEndsAt: string | null
  subscriptionEndsAt: string | null
  createdAt: string
  plan: {
    id: string
    name: string
    price: number
  } | null
  stats: {
    tenantsCount: number
    subscriptionsCount: number
  }
}

interface AdminUser {
  id: string
  name: string
  email: string
  department?: string
  permissions: string[]
}

export default function AdminUsersPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Filters and pagination
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [planFilter, setPlanFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalUsers, setTotalUsers] = useState(0)
  
  // Available plans for filter
  const [plans, setPlans] = useState<Array<{ id: string, name: string }>>([])

  useEffect(() => {
    initializeData()
  }, [])

  useEffect(() => {
    if (admin) {
      fetchUsers()
    }
  }, [admin, searchTerm, statusFilter, planFilter, currentPage])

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

  const fetchUsers = async () => {
    if (!admin) return

    try {
      const response = await adminUsersAPI.getAll({
        page: currentPage,
        limit: 20,
        search: searchTerm || undefined,
        status: statusFilter === 'all' ? undefined : statusFilter,
        plan: planFilter === 'all' ? undefined : planFilter,
      })

      if (response.data.success) {
        setUsers(response.data.data.users)
        setTotalPages(response.data.data.pagination.totalPages)
        setTotalUsers(response.data.data.pagination.totalCount)
        
        // Set plans for filter
        if (response.data.data.filters?.plans) {
          setPlans(response.data.data.filters.plans)
        }
      }
    } catch (err: any) {
      setError('Failed to load users')
    }
  }

  const handleResetPassword = async (userId: string, userName: string) => {
    if (!confirm(`Reset password for ${userName}?`)) return

    try {
      const response = await adminUsersAPI.resetPassword(userId)
      if (response.data.success) {
        alert(`New password: ${response.data.data.newPassword}`)
      }
    } catch (err: any) {
      alert('Failed to reset password')
    }
  }

  const handleToggleUser = async (userId: string, currentStatus: boolean) => {
    try {
      await adminUsersAPI.update(userId, { isActive: !currentStatus })
      await fetchUsers()
    } catch (err: any) {
      alert('Failed to update user status')
    }
  }

  const getStatusBadge = (user: User) => {
    if (!user.isActive) {
      return <Badge variant="outline" className="text-red-600">Inactive</Badge>
    }
    
    switch (user.subscriptionStatus) {
      case 'ACTIVE':
        return <Badge className="bg-green-100 text-green-800">Active</Badge>
      case 'TRIAL':
        return <Badge className="bg-blue-100 text-blue-800">Trial</Badge>
      case 'EXPIRED':
        return <Badge className="bg-red-100 text-red-800">Expired</Badge>
      case 'CANCELLED':
        return <Badge className="bg-gray-100 text-gray-800">Cancelled</Badge>
      default:
        return <Badge variant="outline">{user.subscriptionStatus}</Badge>
    }
  }

  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('all')
    setPlanFilter('all')
    setCurrentPage(1)
  }

  if (isLoading) {
    return (
      <AdminLayout admin={admin || undefined}>
        <div className="p-8 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading users...</p>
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">User Management</h1>
            <p className="text-gray-600">
              Manage all business users and their subscriptions
            </p>
          </div>
          <div className="flex space-x-2">
            <Button onClick={clearFilters} variant="outline">
              <Filter className="mr-2 h-4 w-4" />
              Clear Filters
            </Button>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add User
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <Users className="h-6 w-6 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Users</p>
                  <p className="text-2xl font-bold text-gray-900">{totalUsers}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-green-100 rounded-lg">
                  <TrendingUp className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Active Users</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {users.filter(u => u.isActive && u.subscriptionStatus === 'ACTIVE').length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-yellow-100 rounded-lg">
                  <Calendar className="h-6 w-6 text-yellow-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Trial Users</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {users.filter(u => u.subscriptionStatus === 'TRIAL').length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <Building className="h-6 w-6 text-purple-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Stores</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {users.reduce((sum, u) => sum + u.stats.tenantsCount, 0)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Filter Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>Search</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Name or email..."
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

              <div>
                <Label>Plan</Label>
                <Select value={planFilter} onValueChange={setPlanFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Plans</SelectItem>
                    {plans.map((plan) => (
                      <SelectItem key={plan.id} value={plan.id}>
                        {plan.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Users Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="mr-2 h-5 w-5" />
              Users ({totalUsers})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {users.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No users found</p>
              </div>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Stores</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{user.name}</p>
                            <p className="text-sm text-gray-500">{user.email}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {user.plan ? (
                            <div>
                              <p className="font-medium">{user.plan.name}</p>
                              <p className="text-sm text-gray-500">{formatCurrency(user.plan.price)}/mo</p>
                            </div>
                          ) : (
                            <span className="text-gray-400">No Plan</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(user)}
                        </TableCell>
                        <TableCell>
                          <span className="font-medium">{user.stats.tenantsCount}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">{formatDate(user.createdAt)}</span>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem>
                                <Eye className="mr-2 h-4 w-4" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem>
                                <Edit className="mr-2 h-4 w-4" />
                                Edit User
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => handleResetPassword(user.id, user.name)}
                              >
                                <RotateCcw className="mr-2 h-4 w-4" />
                                Reset Password
                              </DropdownMenuItem>
                              <DropdownMenuItem 
                                onClick={() => handleToggleUser(user.id, user.isActive)}
                                className={user.isActive ? "text-red-600" : "text-green-600"}
                              >
                                <UserX className="mr-2 h-4 w-4" />
                                {user.isActive ? 'Deactivate' : 'Activate'}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center space-x-2 mt-6">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(currentPage - 1)}
                      disabled={currentPage === 1}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-gray-600">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(currentPage + 1)}
                      disabled={currentPage === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  )
}