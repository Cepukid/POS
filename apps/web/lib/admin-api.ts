import axios from 'axios'

const adminAPI = axios.create({
  baseURL: (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api') + '/admin',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor to add admin auth token
adminAPI.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('admin-token')
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor to handle auth errors
adminAPI.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('admin-token')
        localStorage.removeItem('admin-user')
        window.location.href = '/admin/login'
      }
    }
    return Promise.reject(error)
  }
)

// Admin Auth API
export const adminAuthAPI = {
  login: (data: { email: string; password: string }) =>
    adminAPI.post('/auth/login', data),
  
  me: () => adminAPI.get('/auth/me'),
  
  logout: () => adminAPI.post('/auth/logout'),
}

// Admin Users Management API
export const adminUsersAPI = {
  getAll: (params?: {
    page?: number
    limit?: number
    search?: string
    status?: string
    plan?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.search) searchParams.append('search', params.search)
    if (params?.status) searchParams.append('status', params.status)
    if (params?.plan) searchParams.append('plan', params.plan)
    
    const query = searchParams.toString()
    return adminAPI.get(`/users${query ? `?${query}` : ''}`)
  },
  
  getById: (id: string) => adminAPI.get(`/users/${id}`),
  
  update: (id: string, data: {
    name?: string
    email?: string
    planId?: string
    subscriptionStatus?: string
    isActive?: boolean
    trialEndsAt?: string
    subscriptionEndsAt?: string
  }) => adminAPI.put(`/users/${id}`, data),
  
  resetPassword: (id: string) => adminAPI.post(`/users/${id}/reset-password`),
  
  getAnalytics: (id: string) => adminAPI.get(`/users/${id}/analytics`),
  
  delete: (id: string) => adminAPI.delete(`/users/${id}`),
}

// Admin Tenants Management API
export const adminTenantsAPI = {
  getAll: (params?: {
    page?: number
    limit?: number
    search?: string
    status?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.search) searchParams.append('search', params.search)
    if (params?.status) searchParams.append('status', params.status)
    
    const query = searchParams.toString()
    return adminAPI.get(`/tenants${query ? `?${query}` : ''}`)
  },
  
  getById: (id: string) => adminAPI.get(`/tenants/${id}`),
  
  update: (id: string, data: {
    name?: string
    email?: string
    phone?: string
    address?: string
    isActive?: boolean
  }) => adminAPI.patch(`/tenants/${id}`, data),
  
  getAnalyticsSummary: () => adminAPI.get('/tenants/analytics/summary'),
}

// Admin Analytics API
export const adminAnalyticsAPI = {
  getDashboard: (timeRange?: string) => {
    const query = timeRange ? `?timeRange=${timeRange}` : ''
    return adminAPI.get(`/analytics/dashboard${query}`)
  },
  
  getOverview: (timeRange?: string) => {
    const query = timeRange ? `?timeRange=${timeRange}` : ''
    return adminAPI.get(`/analytics/overview${query}`)
  },
  
  getRevenueByPlan: () => adminAPI.get('/analytics/revenue-by-plan'),
  
  getTopTenants: (params?: { limit?: number; timeRange?: string }) => {
    const searchParams = new URLSearchParams()
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.timeRange) searchParams.append('timeRange', params.timeRange)
    
    const query = searchParams.toString()
    return adminAPI.get(`/analytics/top-tenants${query ? `?${query}` : ''}`)
  },
  
  getUserActivity: (timeRange?: string) => {
    const query = timeRange ? `?timeRange=${timeRange}` : ''
    return adminAPI.get(`/analytics/user-activity${query}`)
  },
  
  getSystemHealth: () => adminAPI.get('/analytics/system-health'),
}

// Admin Plans Management API
export const adminPlansAPI = {
  getAll: (params?: {
    page?: number
    limit?: number
    search?: string
    status?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.search) searchParams.append('search', params.search)
    if (params?.status) searchParams.append('status', params.status)
    
    const query = searchParams.toString()
    return adminAPI.get(`/plans${query ? `?${query}` : ''}`)
  },
  
  getById: (id: string) => adminAPI.get(`/plans/${id}`),
  
  create: (data: {
    name: string
    description?: string
    price: number
    yearlyPrice?: number
    currency?: string
    billingCycle?: string
    maxTenants?: number
    maxStaffPerTenant?: number
    features?: string[]
    isPopular?: boolean
  }) => adminAPI.post('/plans', data),
  
  update: (id: string, data: any) => adminAPI.patch(`/plans/${id}`, data),
  
  delete: (id: string) => adminAPI.delete(`/plans/${id}`),
  
  getAnalyticsSummary: () => adminAPI.get('/plans/analytics/summary'),
}

// Admin Management API
export const adminManagementAPI = {
  getAll: (params?: {
    page?: number
    limit?: number
    search?: string
    status?: string
    department?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.search) searchParams.append('search', params.search)
    if (params?.status) searchParams.append('status', params.status)
    if (params?.department) searchParams.append('department', params.department)
    
    const query = searchParams.toString()
    return adminAPI.get(`/admins${query ? `?${query}` : ''}`)
  },
  
  getById: (id: string) => adminAPI.get(`/admins/${id}`),
  
  create: (data: {
    name: string
    email: string
    password: string
    department?: string
    permissions?: string[]
  }) => adminAPI.post('/admins', data),
  
  update: (id: string, data: {
    name?: string
    email?: string
    department?: string
    permissions?: string[]
    isActive?: boolean
  }) => adminAPI.patch(`/admins/${id}`, data),
  
  resetPassword: (id: string) => adminAPI.post(`/admins/${id}/reset-password`),
  
  delete: (id: string) => adminAPI.delete(`/admins/${id}`),
  
  getAnalyticsSummary: () => adminAPI.get('/admins/analytics/summary'),
}

// Admin System Settings API
export const adminSystemAPI = {
  getSettings: () => adminAPI.get('/system/settings'),
  
  updateSettings: (data: {
    general?: {
      platformName?: string
      platformDescription?: string
      supportEmail?: string
      maintenanceMode?: boolean
      registrationEnabled?: boolean
      maxUsersPerPlan?: number
    }
    email?: {
      smtpHost?: string
      smtpPort?: number
      smtpUser?: string
      smtpSecure?: boolean
      fromEmail?: string
      fromName?: string
    }
    security?: {
      jwtExpiry?: number
      passwordMinLength?: number
      enableTwoFactor?: boolean
      sessionTimeout?: number
      maxLoginAttempts?: number
      lockoutDuration?: number
    }
    notifications?: {
      enableUserWelcome?: boolean
      enableSystemAlerts?: boolean
      enablePaymentNotifications?: boolean
      enableMaintenanceNotifications?: boolean
    }
    api?: {
      rateLimit?: number
      enableApiKeys?: boolean
      logRequests?: boolean
      enableCors?: boolean
      corsOrigins?: string
    }
  }) => adminAPI.patch('/system/settings', data),
  
  getHealth: () => adminAPI.get('/system/health'),
  
  createBackup: () => adminAPI.post('/system/backup'),
}

export default adminAPI