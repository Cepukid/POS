'use client'

import { useEffect, useState } from 'react'
import { 
  Users, 
  Building, 
  CreditCard, 
  TrendingUp,
  Activity,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  DollarSign,
  BarChart3
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import AdminLayout from '@/components/layout/admin-layout'

import { adminAuthAPI, adminUsersAPI, adminAnalyticsAPI, adminTenantsAPI, adminPlansAPI } from '@/lib/admin-api'
import { formatCurrency, formatDate } from '@/lib/utils'

interface AdminUser {
  id: string
  name: string
  email: string
  department?: string
  permissions: string[]
}

interface DashboardStats {
  users: {
    total: number
    active: number
    trial: number
    premium: number
    growth: number
  }
  tenants: {
    total: number
    active: number
    suspended: number
    growth: number
  }
  revenue: {
    total: number
    monthly: number
    growth: number
  }
  system: {
    uptime: string
    errors: number
    performance: number
  }
}

interface RecentActivity {
  id: string
  type: 'user_signup' | 'tenant_created' | 'subscription' | 'error'
  message: string
  timestamp: string
  severity: 'info' | 'warning' | 'error' | 'success'
}

export default function AdminDashboardPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    initializeDashboard()
  }, [])

  const initializeDashboard = async () => {
    try {
      // Get admin info from localStorage first
      const adminData = localStorage.getItem('admin-user')
      if (adminData) {
        setAdmin(JSON.parse(adminData))
      }

      // Verify admin session
      const adminResponse = await adminAuthAPI.me()
      if (adminResponse.data.success) {
        setAdmin(adminResponse.data.data)
      }

      // Load dashboard data
      await loadDashboardData()
    } catch (err: any) {
      setError('Failed to load dashboard data')
      console.error('Dashboard error:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const loadDashboardData = async () => {
    try {
      // Get all analytics data from real APIs
      const [overviewRes, usersRes, tenantsRes, plansRes] = await Promise.all([
        adminAnalyticsAPI.getOverview('30d'),
        adminUsersAPI.getAll({ limit: 1 }), // Just for count
        adminTenantsAPI.getAnalyticsSummary(),
        adminPlansAPI.getAnalyticsSummary(),
      ])

      const overview = overviewRes.data.data.overview
      const tenantSummary = tenantsRes.data.data
      const planSummary = plansRes.data.data

      setStats({
        users: {
          total: overview.totalUsers,
          active: overview.totalUsers, // Assuming most are active for now
          trial: Math.floor(overview.totalUsers * 0.3), // Estimate 30% on trial
          premium: Math.floor(overview.totalUsers * 0.7), // Estimate 70% premium
          growth: overview.userGrowth,
        },
        tenants: {
          total: overview.totalTenants,
          active: tenantSummary.activeTenants,
          suspended: tenantSummary.inactiveTenants,
          growth: overview.tenantGrowth,
        },
        revenue: {
          total: overview.totalRevenue,
          monthly: planSummary.monthlyRevenue,
          growth: overview.revenueGrowth,
        },
        system: {
          uptime: '99.8%', // Mock for now - would come from monitoring
          errors: 2, // Mock for now
          performance: 98.5, // Mock for now
        },
      })

      // Mock recent activity for now - in production this would come from audit logs
      setRecentActivity([
        {
          id: '1',
          type: 'user_signup',
          message: 'New user registered recently',
          timestamp: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
          severity: 'success',
        },
        {
          id: '2', 
          type: 'tenant_created',
          message: 'New store was created',
          timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
          severity: 'info',
        },
        {
          id: '3',
          type: 'subscription',
          message: 'Premium subscription activated',
          timestamp: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
          severity: 'success',
        },
        {
          id: '4',
          type: 'error',
          message: 'Minor system maintenance completed',
          timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
          severity: 'warning',
        },
      ])
    } catch (err) {
      console.error('Failed to load dashboard data:', err)
      // Set fallback data if API fails
      setStats({
        users: { total: 0, active: 0, trial: 0, premium: 0, growth: 0 },
        tenants: { total: 0, active: 0, suspended: 0, growth: 0 },
        revenue: { total: 0, monthly: 0, growth: 0 },
        system: { uptime: 'N/A', errors: 0, performance: 0 },
      })
    }
  }

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'user_signup':
        return <Users className="h-4 w-4" />
      case 'tenant_created':
        return <Building className="h-4 w-4" />
      case 'subscription':
        return <CreditCard className="h-4 w-4" />
      case 'error':
        return <AlertTriangle className="h-4 w-4" />
      default:
        return <Activity className="h-4 w-4" />
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'success':
        return 'text-green-600 bg-green-100'
      case 'warning':
        return 'text-yellow-600 bg-yellow-100'
      case 'error':
        return 'text-red-600 bg-red-100'
      default:
        return 'text-blue-600 bg-blue-100'
    }
  }

  if (isLoading) {
    return (
      <AdminLayout admin={admin || undefined}>
        <div className="p-8 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading dashboard...</p>
          </div>
        </div>
      </AdminLayout>
    )
  }

  if (error) {
    return (
      <AdminLayout admin={admin || undefined}>
        <div className="p-8 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <AlertTriangle className="h-12 w-12 text-red-600 mx-auto mb-4" />
            <p className="text-gray-600 mb-4">{error}</p>
            <Button onClick={initializeDashboard}>Retry</Button>
          </div>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout admin={admin || undefined}>
      <div className="p-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Platform Dashboard
          </h1>
          <p className="text-gray-600">
            Overview of POS SIP platform metrics and activity
          </p>
        </div>

        {/* Stats Grid */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {/* Users Stats */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                <Users className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.users.total.toLocaleString()}</div>
                <div className="flex items-center space-x-2 text-xs text-gray-600 mt-1">
                  <TrendingUp className="h-3 w-3 text-green-600" />
                  <span className="text-green-600">+{stats.users.growth}%</span>
                  <span>from last month</span>
                </div>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-600">Active:</span>
                    <span className="font-medium">{stats.users.active}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-600">Trial:</span>
                    <span className="font-medium">{stats.users.trial}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Tenants Stats */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Stores</CardTitle>
                <Building className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.tenants.total.toLocaleString()}</div>
                <div className="flex items-center space-x-2 text-xs text-gray-600 mt-1">
                  <TrendingUp className="h-3 w-3 text-green-600" />
                  <span className="text-green-600">+{stats.tenants.growth}%</span>
                  <span>growth rate</span>
                </div>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-600">Active:</span>
                    <span className="font-medium text-green-600">{stats.tenants.active}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-600">Suspended:</span>
                    <span className="font-medium text-red-600">{stats.tenants.suspended}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Revenue Stats */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Platform Revenue</CardTitle>
                <DollarSign className="h-4 w-4 text-yellow-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(stats.revenue.total)}</div>
                <div className="flex items-center space-x-2 text-xs text-gray-600 mt-1">
                  <TrendingUp className="h-3 w-3 text-green-600" />
                  <span className="text-green-600">+{stats.revenue.growth}%</span>
                  <span>vs last quarter</span>
                </div>
                <div className="mt-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-600">This month:</span>
                    <span className="font-medium">{formatCurrency(stats.revenue.monthly)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* System Health */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">System Health</CardTitle>
                <Activity className="h-4 w-4 text-purple-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{stats.system.uptime}</div>
                <div className="text-xs text-gray-600 mt-1">uptime</div>
                <div className="mt-2 space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-600">Performance:</span>
                    <span className="font-medium text-green-600">{stats.system.performance}%</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-600">Errors (24h):</span>
                    <span className="font-medium text-red-600">{stats.system.errors}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Charts and Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Clock className="mr-2 h-5 w-5" />
                Recent Activity
              </CardTitle>
              <CardDescription>
                Latest platform events and user actions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-start space-x-3 p-3 rounded-lg bg-gray-50">
                    <div className={`p-2 rounded-full ${getSeverityColor(activity.severity)}`}>
                      {getActivityIcon(activity.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900">
                        {activity.message}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatDate(activity.timestamp)}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {activity.type.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="mr-2 h-5 w-5" />
                Quick Actions
              </CardTitle>
              <CardDescription>
                Common administrative tasks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <Button variant="outline" className="h-16 flex flex-col">
                  <Users className="h-5 w-5 mb-1" />
                  <span className="text-sm">Manage Users</span>
                </Button>
                <Button variant="outline" className="h-16 flex flex-col">
                  <Building className="h-5 w-5 mb-1" />
                  <span className="text-sm">View Tenants</span>
                </Button>
                <Button variant="outline" className="h-16 flex flex-col">
                  <CreditCard className="h-5 w-5 mb-1" />
                  <span className="text-sm">Plans & Billing</span>
                </Button>
                <Button variant="outline" className="h-16 flex flex-col">
                  <Activity className="h-5 w-5 mb-1" />
                  <span className="text-sm">System Monitor</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  )
}