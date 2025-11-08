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

export default api