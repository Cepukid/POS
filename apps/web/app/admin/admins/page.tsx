'use client'

import { useEffect, useState } from 'react'
import { 
  UserCheck,
  Search,
  Filter,
  Eye,
  Edit,
  UserX,
  Plus,
  Shield,
  Users,
  Calendar,
  MoreVertical,
  Key,
  Clock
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

import { adminAuthAPI, adminManagementAPI } from '@/lib/admin-api'
import { formatDate } from '@/lib/utils'

interface AdminUser {
  id: string
  name: string
  email: string
  department?: string
  permissions: string[]
  lastLogin?: string
  loginCount: number
  isActive: boolean
  createdAt: string
}

export default function AdminUsersPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [admins, setAdmins] = useState<AdminUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  
  // Filters and pagination
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [totalAdmins, setTotalAdmins] = useState(0)
  
  // Available departments for filter
  const [departments, setDepartments] = useState<string[]>([])

  useEffect(() => {
    initializeData()
  }, [])

  useEffect(() => {
    if (admin) {
      fetchAdmins()
    }
  }, [admin, searchTerm, statusFilter, departmentFilter, currentPage])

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

  const fetchAdmins = async () => {
    if (!admin) return

    try {
      const response = await adminManagementAPI.getAll({
        page: currentPage,
        limit: 20,
        search: searchTerm || undefined,
        status: statusFilter === 'all' ? undefined : statusFilter,
        department: departmentFilter === 'all' ? undefined : departmentFilter,
      })

      if (response.data.success) {
        setAdmins(response.data.data.admins)
        setTotalPages(response.data.data.pagination.totalPages)
        setTotalAdmins(response.data.data.pagination.totalCount)
        
        // Set departments for filter
        if (response.data.data.filters?.departments) {
          setDepartments(response.data.data.filters.departments)
        }
      }
    } catch (err: any) {
      setError('Failed to load admins')
    }
  }

  const handleToggleAdmin = async (adminId: string, currentStatus: boolean) => {
    if (adminId === admin?.id) {
      alert('You cannot deactivate your own account')
      return
    }

    try {
      await adminManagementAPI.update(adminId, { isActive: !currentStatus })
      await fetchAdmins()
    } catch (err: any) {
      alert('Failed to update admin status')
    }
  }

  const handleResetPassword = async (adminId: string, adminName: string) => {
    if (!confirm(`Reset password for ${adminName}?`)) return

    try {
      const response = await adminManagementAPI.resetPassword(adminId)
      if (response.data.success) {
        alert(`New password for ${adminName}: ${response.data.data.newPassword}`)
      }
    } catch (err: any) {
      alert('Failed to reset password')
    }
  }

  const getStatusBadge = (adminUser: AdminUser) => {
    return adminUser.isActive 
      ? <Badge className="bg-green-100 text-green-800">Active</Badge>
      : <Badge className="bg-red-100 text-red-800">Inactive</Badge>
  }

  const getPermissionsBadge = (permissions: string[]) => {
    if (permissions.includes('*')) {
      return <Badge className="bg-purple-100 text-purple-800">Super Admin</Badge>
    }
    return <Badge variant="outline">{permissions.length} permissions</Badge>
  }

  const clearFilters = () => {
    setSearchTerm('')
    setStatusFilter('all')
    setDepartmentFilter('all')
    setCurrentPage(1)
  }

  if (isLoading) {
    return (
      <AdminLayout admin={admin || undefined}>
        <div className="p-8 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading admins...</p>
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Admin Management</h1>
            <p className="text-gray-600">
              Manage platform administrators and their permissions
            </p>
          </div>
          <div className="flex space-x-2">
            <Button onClick={clearFilters} variant="outline">
              <Filter className="mr-2 h-4 w-4" />
              Clear Filters
            </Button>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Admin
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <UserCheck className="h-6 w-6 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Admins</p>
                  <p className="text-2xl font-bold text-gray-900">{totalAdmins}</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Shield className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Active Admins</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {admins.filter(a => a.isActive).length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <Users className="h-6 w-6 text-purple-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Super Admins</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {admins.filter(a => a.permissions.includes('*')).length}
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
                  <p className="text-sm font-medium text-gray-600">Departments</p>
                  <p className="text-2xl font-bold text-gray-900">{departments.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg">Filter Admins</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>Search</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Name, email, or department..."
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
                <Label>Department</Label>
                <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Departments</SelectItem>
                    {departments.map((dept) => (
                      <SelectItem key={dept} value={dept}>
                        {dept}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Admins Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <UserCheck className="mr-2 h-5 w-5" />
              Platform Administrators ({totalAdmins})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {admins.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <UserCheck className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>No admins found</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Admin</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Permissions</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Login Count</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {admins.map((adminUser) => (
                    <TableRow key={adminUser.id}>
                      <TableCell>
                        <div className="flex items-center">
                          <div className="h-8 w-8 bg-red-100 rounded-full flex items-center justify-center mr-3">
                            <Shield className="h-4 w-4 text-red-600" />
                          </div>
                          <div>
                            <p className="font-medium">{adminUser.name}</p>
                            <p className="text-sm text-gray-500">{adminUser.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {adminUser.department ? (
                          <Badge variant="outline">{adminUser.department}</Badge>
                        ) : (
                          <span className="text-gray-400">No Department</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {getPermissionsBadge(adminUser.permissions)}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(adminUser)}
                      </TableCell>
                      <TableCell>
                        {adminUser.lastLogin ? (
                          <div className="flex items-center text-sm">
                            <Clock className="h-3 w-3 mr-1 text-gray-400" />
                            {formatDate(adminUser.lastLogin)}
                          </div>
                        ) : (
                          <span className="text-gray-400">Never</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{adminUser.loginCount}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{formatDate(adminUser.createdAt)}</span>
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
                              Edit Admin
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleResetPassword(adminUser.id, adminUser.name)}
                            >
                              <Key className="mr-2 h-4 w-4" />
                              Reset Password
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleToggleAdmin(adminUser.id, adminUser.isActive)}
                              className={adminUser.isActive ? "text-red-600" : "text-green-600"}
                              disabled={adminUser.id === admin?.id}
                            >
                              <UserX className="mr-2 h-4 w-4" />
                              {adminUser.isActive ? 'Deactivate' : 'Activate'}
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
      </div>
    </AdminLayout>
  )
}