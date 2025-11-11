import axios from 'axios'

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('auth-token')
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
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth-token')
        localStorage.removeItem('user')
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  register: (data: {
    email: string
    password: string
    name: string
    planId?: string
    tenantName: string
    tenantSlug: string
  }) => api.post('/auth/register', data),
  
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  
  posLogin: (data: { tenantSlug: string; pin: string; deviceId?: string }) =>
    api.post('/auth/pos-login', data),
  
  me: () => api.get('/auth/me'),
}

// Tenants API
export const tenantsAPI = {
  getAll: () => api.get('/tenants'),
  
  create: (data: {
    name: string
    slug: string
    email?: string
    phone?: string
    address?: string
  }) => api.post('/tenants', data),
  
  getById: (id: string) => api.get(`/tenants/${id}`),
  
  update: (id: string, data: {
    name?: string
    email?: string
    phone?: string
    address?: string
    settings?: any
  }) => api.put(`/tenants/${id}`, data),
  
  delete: (id: string) => api.delete(`/tenants/${id}`),
}

// Plans API
export const plansAPI = {
  getAll: () => api.get('/plans'),
  getById: (id: string) => api.get(`/plans/${id}`),
}

// Staff API
export const staffAPI = {
  getByTenant: (tenantId: string) => api.get(`/staff/${tenantId}`),
  
  create: (data: {
    name: string
    pin: string
    role?: 'CASHIER' | 'MANAGER'
    tenantId: string
  }) => api.post('/staff', data),
  
  update: (id: string, data: {
    name?: string
    pin?: string
    role?: 'CASHIER' | 'MANAGER'
  }) => api.put(`/staff/${id}`, data),
  
  delete: (id: string) => api.delete(`/staff/${id}`),
}

// Categories API
export const categoriesAPI = {
  getByTenant: (tenantId: string) => api.get(`/categories/${tenantId}`),
  
  create: (data: {
    name: string
    description?: string
    icon?: string
    color?: string
    parentId?: string
    tenantId: string
  }) => api.post('/categories', data),
  
  update: (id: string, data: {
    name?: string
    description?: string
    icon?: string
    color?: string
    parentId?: string
    sortOrder?: number
  }) => api.put(`/categories/${id}`, data),
  
  delete: (id: string) => api.delete(`/categories/${id}`),
}

// Files API
export const filesAPI = {
  upload: (file: File, bucketType: string) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post(`/files/upload/${bucketType}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
  
  delete: (bucketType: string, fileId: string) => 
    api.delete(`/files/${bucketType}/${fileId}`),
}

// Products API
export const productsAPI = {
  getByTenant: (tenantId: string, params?: {
    categoryId?: string
    search?: string
    page?: number
    limit?: number
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.categoryId) searchParams.append('categoryId', params.categoryId)
    if (params?.search) searchParams.append('search', params.search)
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    
    const query = searchParams.toString()
    return api.get(`/products/${tenantId}${query ? `?${query}` : ''}`)
  },
  
  getById: (id: string) => api.get(`/products/detail/${id}`),
  
  create: (data: {
    name: string
    description?: string
    sku?: string
    price: number
    cost?: number
    stock?: number
    minStock?: number
    categoryId?: string
    tenantId: string
    image?: string
  }) => api.post('/products', data),
  
  update: (id: string, data: {
    name?: string
    description?: string
    sku?: string
    price?: number
    cost?: number
    stock?: number
    minStock?: number
    categoryId?: string
    image?: string
  }) => api.put(`/products/${id}`, data),
  
  delete: (id: string) => api.delete(`/products/${id}`),
  
  updateStock: (id: string, stock: number) => 
    api.patch(`/products/${id}/stock`, { stock }),
}

// Stock API
export const stockAPI = {
  getMovements: (productId: string, params?: {
    page?: number
    limit?: number
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    
    const query = searchParams.toString()
    return api.get(`/stock/movements/${productId}${query ? `?${query}` : ''}`)
  },
  
  getTenantMovements: (tenantId: string, params?: {
    page?: number
    limit?: number
    type?: string
    productId?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.type) searchParams.append('type', params.type)
    if (params?.productId) searchParams.append('productId', params.productId)
    
    const query = searchParams.toString()
    return api.get(`/stock/movements/tenant/${tenantId}${query ? `?${query}` : ''}`)
  },
  
  adjustStock: (data: {
    productId: string
    quantity: number
    reason?: string
    type?: 'ADJUSTMENT' | 'SET'
  }) => api.post('/stock/adjust', data),
  
  bulkAdjustStock: (data: {
    adjustments: Array<{
      productId: string
      quantity: number
      type?: 'ADJUSTMENT' | 'SET'
    }>
    reason?: string
  }) => api.post('/stock/bulk-adjust', data),
  
  getLowStock: (tenantId: string) => api.get(`/stock/low-stock/${tenantId}`),
}

// Orders API
export const ordersAPI = {
  getByTenant: (tenantId: string, params?: {
    page?: number
    limit?: number
    status?: string
    startDate?: string
    endDate?: string
    staffId?: string
    paymentMethod?: string
    search?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.status) searchParams.append('status', params.status)
    if (params?.startDate) searchParams.append('startDate', params.startDate)
    if (params?.endDate) searchParams.append('endDate', params.endDate)
    if (params?.staffId) searchParams.append('staffId', params.staffId)
    if (params?.paymentMethod) searchParams.append('paymentMethod', params.paymentMethod)
    if (params?.search) searchParams.append('search', params.search)
    
    const query = searchParams.toString()
    return api.get(`/orders/${tenantId}${query ? `?${query}` : ''}`)
  },
  
  getById: (id: string) => api.get(`/orders/detail/${id}`),
  
  updateStatus: (id: string, data: {
    status: string
    notes?: string
  }) => api.patch(`/orders/${id}/status`, data),
  
  getStats: (tenantId: string, period?: string) => {
    const query = period ? `?period=${period}` : ''
    return api.get(`/orders/stats/${tenantId}${query}`)
  },
}

// Shifts API
export const shiftsAPI = {
  getByTenant: (tenantId: string, params?: {
    page?: number
    limit?: number
    status?: string
    staffId?: string
    startDate?: string
    endDate?: string
  }) => {
    const searchParams = new URLSearchParams()
    if (params?.page) searchParams.append('page', params.page.toString())
    if (params?.limit) searchParams.append('limit', params.limit.toString())
    if (params?.status) searchParams.append('status', params.status)
    if (params?.staffId) searchParams.append('staffId', params.staffId)
    if (params?.startDate) searchParams.append('startDate', params.startDate)
    if (params?.endDate) searchParams.append('endDate', params.endDate)
    
    const query = searchParams.toString()
    return api.get(`/shifts/${tenantId}${query ? `?${query}` : ''}`)
  },
  
  getActiveShifts: (tenantId: string) => api.get(`/shifts/${tenantId}/active`),
  
  getById: (id: string) => api.get(`/shifts/detail/${id}`),
  
  closeShift: (id: string, data?: { notes?: string }) => 
    api.patch(`/shifts/${id}/close`, data || {}),
  
  getSummary: (tenantId: string, period?: string) => {
    const query = period ? `?period=${period}` : ''
    return api.get(`/shifts/${tenantId}/summary${query}`)
  },
}

export default api