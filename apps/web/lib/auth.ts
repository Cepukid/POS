interface User {
  id: string
  email: string
  name: string
  plan?: {
    id: string
    name: string
    maxTenants: number
  }
  subscriptionStatus: string
  tenants: Array<{
    id: string
    name: string
    slug: string
  }>
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('auth-token')
}

export function setAuthToken(token: string): void {
  if (typeof window === 'undefined') return
  localStorage.setItem('auth-token', token)
}

export function removeAuthToken(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem('auth-token')
  localStorage.removeItem('user')
}

export function getUser(): User | null {
  if (typeof window === 'undefined') return null
  const userStr = localStorage.getItem('user')
  if (!userStr) return null
  
  try {
    return JSON.parse(userStr)
  } catch {
    return null
  }
}

export function setUser(user: User): void {
  if (typeof window === 'undefined') return
  localStorage.setItem('user', JSON.stringify(user))
}

export function isAuthenticated(): boolean {
  return !!getAuthToken()
}

export function requireAuth() {
  if (typeof window === 'undefined') return
  
  if (!isAuthenticated()) {
    window.location.href = '/login'
    return
  }
}

export function logout(): void {
  removeAuthToken()
  window.location.href = '/login'
}