'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { 
  Shield, 
  Users, 
  Building,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  AlertCircle,
  Database,
  Activity,
  UserCheck,
  Store
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { adminAuthAPI } from '@/lib/admin-api'

interface AdminLayoutProps {
  children: React.ReactNode
  admin?: {
    id: string
    name: string
    email: string
    department?: string
    permissions: string[]
  }
}

const adminNavigation = [
  {
    name: 'Dashboard',
    href: '/admin/dashboard',
    icon: BarChart3,
    description: 'Platform overview and metrics',
  },
  {
    name: 'Users',
    href: '/admin/users',
    icon: Users,
    description: 'Manage business users',
  },
  {
    name: 'Tenants',
    href: '/admin/tenants', 
    icon: Building,
    description: 'Monitor all stores',
  },
  {
    name: 'Plans',
    href: '/admin/plans',
    icon: CreditCard,
    description: 'Subscription plans management',
  },
  {
    name: 'Analytics',
    href: '/admin/analytics',
    icon: Activity,
    description: 'Platform-wide analytics',
  },
  {
    name: 'System',
    href: '/admin/system',
    icon: Database,
    description: 'System configuration',
  },
  {
    name: 'Admins',
    href: '/admin/admins',
    icon: UserCheck,
    description: 'Admin user management',
  },
]

export default function AdminLayout({ children, admin }: AdminLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [currentAdmin, setCurrentAdmin] = useState<AdminLayoutProps['admin']>(admin)
  const [isLoading, setIsLoading] = useState(!admin)

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('admin-token')
      if (!token) {
        router.push('/admin/login')
        return
      }

      if (!currentAdmin) {
        try {
          const response = await adminAuthAPI.me()
          if (response.data.success) {
            setCurrentAdmin(response.data.data)
          }
        } catch (error) {
          router.push('/admin/login')
          return
        }
      }
      setIsLoading(false)
    }

    checkAuth()
  }, [router, currentAdmin])

  const handleLogout = async () => {
    try {
      await adminAuthAPI.logout()
    } catch (error) {
      // Continue with logout even if API call fails
    }
    localStorage.removeItem('admin-token')
    localStorage.removeItem('admin-user')
    router.push('/admin/login')
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading admin portal...</p>
        </div>
      </div>
    )
  }

  const isActive = (href: string) => {
    if (href === '/admin/dashboard') {
      return pathname === href
    }
    return pathname.startsWith(href)
  }

  const hasPermission = (requiredPermission: string) => {
    if (!admin?.permissions) return false
    return admin.permissions.includes('*') || admin.permissions.includes(requiredPermission)
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Mobile menu overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-gray-600 bg-opacity-75" onClick={() => setIsMobileMenuOpen(false)} />
        </div>
      )}

      {/* Sidebar */}
      <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
        isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:static lg:inset-0`}>
        
        {/* Logo */}
        <div className="p-6 border-b border-gray-200">
          <Link href="/admin/dashboard" className="flex items-center space-x-2">
            <div className="flex items-center justify-center w-8 h-8 bg-red-600 rounded-lg">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="text-xl font-bold text-gray-900">Admin Portal</span>
              <p className="text-xs text-gray-500">POS SIP Platform</p>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="lg:hidden absolute top-6 right-6 text-gray-400 hover:text-gray-600"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Admin Info */}
        {currentAdmin && (
          <div className="p-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <div className="h-10 w-10 bg-red-100 rounded-lg flex items-center justify-center">
                    <Shield className="h-5 w-5 text-red-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {currentAdmin.name}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {currentAdmin.email}
                    </p>
                    {currentAdmin.department && (
                      <Badge variant="outline" className="mt-1 text-xs">
                        {currentAdmin.department}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 px-4 py-2 space-y-1 overflow-y-auto">
          <div className="px-3 py-2">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
              Platform Admin
            </p>
          </div>
          {adminNavigation.map((item) => {
            const active = isActive(item.href)
            const permitted = hasPermission('*') || currentAdmin?.permissions.includes('*') // For now, check if super admin
            
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                  active
                    ? 'bg-red-50 text-red-700 border-r-2 border-red-700'
                    : permitted
                    ? 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    : 'text-gray-400 cursor-not-allowed'
                }`}
                onClick={(e) => {
                  if (!permitted) {
                    e.preventDefault()
                  }
                  setIsMobileMenuOpen(false)
                }}
              >
                <item.icon
                  className={`mr-3 h-5 w-5 flex-shrink-0 ${
                    active 
                      ? 'text-red-700' 
                      : permitted 
                      ? 'text-gray-400 group-hover:text-gray-500' 
                      : 'text-gray-300'
                  }`}
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span>{item.name}</span>
                    {!permitted && (
                      <AlertCircle className="h-3 w-3 text-gray-300" />
                    )}
                  </div>
                </div>
              </Link>
            )
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="p-4 border-t border-gray-200">
          {currentAdmin && (
            <div className="flex items-center space-x-3 mb-3">
              <div className="h-8 w-8 bg-gray-200 rounded-full flex items-center justify-center">
                <span className="text-xs font-medium text-gray-600">
                  {currentAdmin.name?.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">
                  {currentAdmin.name}
                </p>
                <p className="text-xs text-gray-500 truncate">
                  {currentAdmin.email}
                </p>
              </div>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleLogout}
          >
            <LogOut className="mr-2 h-4 w-4" />
            Keluar
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {/* Mobile header */}
        <div className="lg:hidden bg-white border-b border-gray-200">
          <div className="flex items-center justify-between h-16 px-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center space-x-2">
              <Shield className="h-5 w-5 text-red-600" />
              <span className="text-sm font-medium">Admin Portal</span>
            </div>
          </div>
        </div>

        {/* Page Content */}
        {children}
      </main>
    </div>
  )
}