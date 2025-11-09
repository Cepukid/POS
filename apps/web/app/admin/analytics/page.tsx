'use client'

import { useEffect, useState } from 'react'
import { 
  Activity,
  TrendingUp,
  TrendingDown,
  Users,
  Building,
  DollarSign,
  Calendar,
  BarChart3,
  PieChart,
  Download,
  RefreshCw
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import AdminLayout from '@/components/layout/admin-layout'

import { adminAuthAPI, adminAnalyticsAPI } from '@/lib/admin-api'
import { formatDate, formatCurrency } from '@/lib/utils'

interface AnalyticsData {
  overview: {
    totalRevenue: number
    revenueGrowth: number
    totalUsers: number
    userGrowth: number
    totalTenants: number
    tenantGrowth: number
    activeSubscriptions: number
    subscriptionGrowth: number
  }
  revenueByPlan: {
    planName: string
    revenue: number
    subscribers: number
    percentage: number
  }[]
  topTenants: {
    id: string
    name: string
    owner: string
    revenue: number
    orders: number
  }[]
  userActivity: {
    date: string
    newUsers: number
    activeUsers: number
  }[]
  systemHealth: {
    uptime: number
    responseTime: number
    errorRate: number
    status: 'healthy' | 'warning' | 'critical'
  }
}

interface AdminUser {
  id: string
  name: string
  email: string
  department?: string
  permissions: string[]
}

export default function AdminAnalyticsPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [timeRange, setTimeRange] = useState('30d')

  useEffect(() => {
    initializeData()
  }, [])

  useEffect(() => {
    if (admin) {
      fetchAnalytics()
    }
  }, [admin, timeRange])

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

  const fetchAnalytics = async () => {
    if (!admin) return

    try {
      // Use the dashboard endpoint that has all data combined
      const response = await adminAnalyticsAPI.getDashboard(timeRange)

      if (response.data.success) {
        const analyticsData: AnalyticsData = response.data.data
        setAnalytics(analyticsData)
      } else {
        throw new Error(response.data.error || 'Failed to load analytics')
      }
    } catch (err: any) {
      setError('Failed to load analytics data')
      console.error('Analytics error:', err)
      
      // Fallback to individual endpoint calls if dashboard fails
      try {
        const [overviewRes, revenueByPlanRes, topTenantsRes, userActivityRes, systemHealthRes] = await Promise.all([
          adminAnalyticsAPI.getOverview(timeRange),
          adminAnalyticsAPI.getRevenueByPlan(),
          adminAnalyticsAPI.getTopTenants({ limit: 5, timeRange }),
          adminAnalyticsAPI.getUserActivity(timeRange),
          adminAnalyticsAPI.getSystemHealth(),
        ])

        const analyticsData: AnalyticsData = {
          overview: overviewRes.data.data.overview,
          revenueByPlan: revenueByPlanRes.data.data.revenueByPlan,
          topTenants: topTenantsRes.data.data.topTenants,
          userActivity: userActivityRes.data.data.userActivity,
          systemHealth: systemHealthRes.data.data.systemHealth,
        }

        setAnalytics(analyticsData)
        setError('') // Clear error if fallback succeeds
      } catch (fallbackErr) {
        console.error('Fallback analytics error:', fallbackErr)
      }
    }
  }

  const getGrowthBadge = (growth: number) => {
    if (growth > 0) {
      return (
        <Badge className="bg-green-100 text-green-800">
          <TrendingUp className="h-3 w-3 mr-1" />
          +{growth}%
        </Badge>
      )
    } else if (growth < 0) {
      return (
        <Badge className="bg-red-100 text-red-800">
          <TrendingDown className="h-3 w-3 mr-1" />
          {growth}%
        </Badge>
      )
    }
    return (
      <Badge variant="outline">
        0%
      </Badge>
    )
  }

  const getHealthBadge = (status: string) => {
    switch (status) {
      case 'healthy':
        return <Badge className="bg-green-100 text-green-800">Healthy</Badge>
      case 'warning':
        return <Badge className="bg-yellow-100 text-yellow-800">Warning</Badge>
      case 'critical':
        return <Badge className="bg-red-100 text-red-800">Critical</Badge>
      default:
        return <Badge variant="outline">Unknown</Badge>
    }
  }

  if (isLoading) {
    return (
      <AdminLayout admin={admin || undefined}>
        <div className="p-8 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading analytics...</p>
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Platform Analytics</h1>
            <p className="text-gray-600">
              Monitor platform performance and business metrics
            </p>
          </div>
          <div className="flex space-x-2">
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="90d">Last 3 months</SelectItem>
                <SelectItem value="1y">Last year</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={fetchAnalytics}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button>
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </div>

        {analytics && (
          <>
            {/* Overview Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {formatCurrency(analytics.overview.totalRevenue)}
                      </p>
                    </div>
                    <div className="p-3 bg-blue-100 rounded-lg">
                      <DollarSign className="h-6 w-6 text-blue-600" />
                    </div>
                  </div>
                  <div className="mt-4">
                    {getGrowthBadge(analytics.overview.revenueGrowth)}
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Users</p>
                      <p className="text-2xl font-bold text-gray-900">{analytics.overview.totalUsers}</p>
                    </div>
                    <div className="p-3 bg-green-100 rounded-lg">
                      <Users className="h-6 w-6 text-green-600" />
                    </div>
                  </div>
                  <div className="mt-4">
                    {getGrowthBadge(analytics.overview.userGrowth)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Active Stores</p>
                      <p className="text-2xl font-bold text-gray-900">{analytics.overview.totalTenants}</p>
                    </div>
                    <div className="p-3 bg-yellow-100 rounded-lg">
                      <Building className="h-6 w-6 text-yellow-600" />
                    </div>
                  </div>
                  <div className="mt-4">
                    {getGrowthBadge(analytics.overview.tenantGrowth)}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Active Subscriptions</p>
                      <p className="text-2xl font-bold text-gray-900">{analytics.overview.activeSubscriptions}</p>
                    </div>
                    <div className="p-3 bg-purple-100 rounded-lg">
                      <Activity className="h-6 w-6 text-purple-600" />
                    </div>
                  </div>
                  <div className="mt-4">
                    {getGrowthBadge(analytics.overview.subscriptionGrowth)}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              {/* Revenue by Plan */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <PieChart className="mr-2 h-5 w-5" />
                    Revenue by Plan
                  </CardTitle>
                  <CardDescription>
                    Revenue breakdown by subscription plan
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {analytics.revenueByPlan.map((plan) => (
                      <div key={plan.planName} className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div 
                            className="w-3 h-3 rounded-full"
                            style={{
                              backgroundColor: 
                                plan.planName === 'Professional' ? '#3b82f6' :
                                plan.planName === 'Enterprise' ? '#8b5cf6' : '#10b981'
                            }}
                          />
                          <div>
                            <p className="font-medium">{plan.planName}</p>
                            <p className="text-sm text-gray-500">{plan.subscribers} subscribers</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">{formatCurrency(plan.revenue)}</p>
                          <p className="text-sm text-gray-500">{plan.percentage}%</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* System Health */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Activity className="mr-2 h-5 w-5" />
                    System Health
                  </CardTitle>
                  <CardDescription>
                    Platform performance metrics
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">System Status</span>
                      {getHealthBadge(analytics.systemHealth.status)}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Uptime</span>
                      <span className="text-sm text-gray-600">{analytics.systemHealth.uptime}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Avg Response Time</span>
                      <span className="text-sm text-gray-600">{analytics.systemHealth.responseTime}ms</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Error Rate</span>
                      <span className="text-sm text-gray-600">{analytics.systemHealth.errorRate}%</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Top Performing Tenants */}
            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <BarChart3 className="mr-2 h-5 w-5" />
                  Top Performing Stores
                </CardTitle>
                <CardDescription>
                  Highest revenue generating stores this month
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analytics.topTenants.map((tenant, index) => (
                    <div key={tenant.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center justify-center w-8 h-8 bg-blue-100 rounded-lg">
                          <span className="text-sm font-bold text-blue-600">#{index + 1}</span>
                        </div>
                        <div>
                          <p className="font-medium">{tenant.name}</p>
                          <p className="text-sm text-gray-500">Owner: {tenant.owner}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{formatCurrency(tenant.revenue)}</p>
                        <p className="text-sm text-gray-500">{tenant.orders} orders</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* User Activity */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Users className="mr-2 h-5 w-5" />
                  User Activity ({timeRange})
                </CardTitle>
                <CardDescription>
                  Daily new user registrations and active users
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analytics.userActivity.slice(-7).map((day) => (
                    <div key={day.date} className="flex items-center justify-between p-3 border rounded-lg">
                      <span className="text-sm font-medium">{formatDate(day.date)}</span>
                      <div className="flex space-x-6">
                        <div className="text-center">
                          <p className="text-lg font-bold text-green-600">{day.newUsers}</p>
                          <p className="text-xs text-gray-500">New Users</p>
                        </div>
                        <div className="text-center">
                          <p className="text-lg font-bold text-blue-600">{day.activeUsers}</p>
                          <p className="text-xs text-gray-500">Active Users</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AdminLayout>
  )
}