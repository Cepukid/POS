'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { 
  Store, 
  BarChart3, 
  Users, 
  Package, 
  Settings, 
  LogOut,
  ChevronDown,
  Home,
  CreditCard,
  Building,
  User,
  Plus,
  FolderOpen,
  TrendingUp,
  PieChart
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { getUser, logout } from '@/lib/auth'

interface SidebarProps {
  tenant?: {
    id: string
    name: string
    slug: string
  }
}

const tenantNavigation = [
  { name: 'Dashboard', href: '', icon: Home },
  { name: 'Transaksi', href: '/transactions', icon: BarChart3 },
  { name: 'Laporan', href: '/reports', icon: PieChart },
  { name: 'Kategori', href: '/categories', icon: FolderOpen },
  { name: 'Produk', href: '/products', icon: Package },
  { name: 'Kelola Stok', href: '/stock', icon: TrendingUp },
  { name: 'Staff', href: '/staff', icon: Users },
  { name: 'Pengaturan Toko', href: '/settings', icon: Settings },
]

const globalNavigation = [
  { name: 'Dashboard', href: '/dashboard', icon: Home },
  { name: 'Kelola Toko', href: '/tenants', icon: Building },
  { name: 'Paket Langganan', href: '/plans', icon: CreditCard },
  { name: 'Pengaturan Akun', href: '/account', icon: User },
]

export default function Sidebar({ tenant }: SidebarProps) {
  const pathname = usePathname()
  const user = getUser()

  const handleLogout = () => {
    logout()
  }

  const getTenantHref = (item: typeof tenantNavigation[0]) => {
    if (!tenant) return item.href
    return `/dashboard/${tenant.slug}${item.href}`
  }

  const isTenantActive = (item: typeof tenantNavigation[0]) => {
    const href = getTenantHref(item)
    if (href === `/dashboard/${tenant?.slug}`) {
      return pathname === href
    }
    return pathname.startsWith(href)
  }

  const isGlobalActive = (item: typeof globalNavigation[0]) => {
    if (item.href === '/dashboard') {
      return pathname === '/dashboard' || pathname === '/'
    }
    return pathname.startsWith(item.href)
  }

  return (
    <div className="w-64 bg-white border-r border-gray-200 flex flex-col h-full">
      {/* Logo */}
      <div className="p-6 border-b border-gray-200">
        <Link href="/" className="flex items-center space-x-2">
          <Store className="h-8 w-8 text-blue-600" />
          <span className="text-xl font-bold text-gray-900">POS SIP</span>
        </Link>
      </div>

      {/* Tenant Info */}
      {tenant && (
        <div className="p-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Store className="h-5 w-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {tenant.name}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {tenant.slug}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-4 py-2 space-y-1">
        {/* Tenant Navigation - Only show when inside a tenant */}
        {tenant && (
          <>
            <div className="px-3 py-2">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Kelola Toko</p>
            </div>
            {tenantNavigation.map((item) => (
              <Link
                key={item.name}
                href={getTenantHref(item)}
                className={`group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                  isTenantActive(item)
                    ? 'bg-blue-50 text-blue-700 border-r-2 border-blue-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                <item.icon
                  className={`mr-3 h-5 w-5 ${
                    isTenantActive(item) ? 'text-blue-700' : 'text-gray-400 group-hover:text-gray-500'
                  }`}
                />
                {item.name}
              </Link>
            ))}
            <div className="my-4 border-t border-gray-200"></div>
          </>
        )}

        {/* Global Navigation - Always visible */}
        <div className="px-3 py-2">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            {tenant ? 'Menu Global' : 'Menu Utama'}
          </p>
        </div>
        
        {/* Global navigation items */}
        {globalNavigation.map((item) => (
          <Link
            key={item.name}
            href={item.href}
            className={`group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              isGlobalActive(item)
                ? 'bg-blue-50 text-blue-700 border-r-2 border-blue-700'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
            }`}
          >
            <item.icon
              className={`mr-3 h-5 w-5 ${
                isGlobalActive(item) ? 'text-blue-700' : 'text-gray-400 group-hover:text-gray-500'
              }`}
            />
            {item.name}
          </Link>
        ))}
      </nav>

      {/* User Info & Logout */}
      <div className="p-4 border-t border-gray-200">
        <div className="flex items-center space-x-3 mb-3">
          <div className="h-8 w-8 bg-gray-200 rounded-full flex items-center justify-center">
            <span className="text-xs font-medium text-gray-600">
              {user?.name?.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">
              {user?.name}
            </p>
            <p className="text-xs text-gray-500 truncate">
              {user?.email}
            </p>
          </div>
        </div>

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
  )
}