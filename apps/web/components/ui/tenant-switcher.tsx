'use client'

import { useState, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { ChevronDown, Store, Plus, Check, Building, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { tenantsAPI } from '@/lib/api'

interface Tenant {
  id: string
  name: string
  slug: string
  email?: string
  phone?: string
  address?: string
  logo?: string
  settings?: {
    logo?: string
  }
}

interface TenantSwitcherProps {
  currentTenant?: {
    id: string
    name: string
    slug: string
  }
  className?: string
}

export default function TenantSwitcher({ currentTenant, className }: TenantSwitcherProps) {
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [filteredTenants, setFilteredTenants] = useState<Tenant[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [recentTenants, setRecentTenants] = useState<string[]>([])
  const router = useRouter()
  const pathname = usePathname()

  // Helper function to get logo URL
  const getTenantLogoUrl = (tenant: Tenant) => {
    const logo = tenant.settings?.logo || tenant.logo
    
    if (!logo) return null
    
    // If it's already a full URL, return as is
    if (logo.startsWith('http')) return logo
    
    // If it starts with /api, construct full URL
    if (logo.startsWith('/api')) {
      return `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}${logo}`
    }
    
    return logo
  }

  useEffect(() => {
    fetchTenants()
    loadRecentTenants()
  }, [])

  const loadRecentTenants = () => {
    try {
      const recent = localStorage.getItem('recent-tenants')
      if (recent) {
        setRecentTenants(JSON.parse(recent))
      }
    } catch (error) {
      console.error('Failed to load recent tenants:', error)
    }
  }

  const saveRecentTenant = (tenantId: string) => {
    try {
      let recent = [...recentTenants]
      recent = recent.filter(id => id !== tenantId) // Remove if exists
      recent.unshift(tenantId) // Add to front
      recent = recent.slice(0, 3) // Keep only 3 most recent
      
      setRecentTenants(recent)
      localStorage.setItem('recent-tenants', JSON.stringify(recent))
    } catch (error) {
      console.error('Failed to save recent tenant:', error)
    }
  }

  // Filter tenants based on search query
  useEffect(() => {
    if (!searchQuery) {
      setFilteredTenants(tenants)
    } else {
      const filtered = tenants.filter(tenant =>
        tenant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tenant.slug.toLowerCase().includes(searchQuery.toLowerCase())
      )
      setFilteredTenants(filtered)
    }
  }, [tenants, searchQuery])

  const fetchTenants = async () => {
    setIsLoading(true)
    try {
      const response = await tenantsAPI.getAll()
      if (response.data.success) {
        const tenantData = response.data.data || []
        setTenants(tenantData)
        setFilteredTenants(tenantData)
      }
    } catch (error) {
      console.error('Failed to fetch tenants:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleTenantSwitch = (tenant: Tenant) => {
    if (currentTenant?.id === tenant.id) {
      return // Don't navigate to the same tenant
    }
    
    // Save to recent tenants
    saveRecentTenant(tenant.id)
    
    // Extract the current path after the tenant slug to maintain context
    const pathParts = pathname.split('/').filter(Boolean)
    
    // If we're currently in a tenant context, preserve the sub-path
    if (pathParts.length > 2 && pathParts[0] === 'dashboard') {
      const subPath = pathParts.slice(2).join('/')
      const newPath = `/dashboard/${tenant.slug}${subPath ? `/${subPath}` : ''}`
      router.push(newPath)
    } else {
      // Default to tenant dashboard
      router.push(`/dashboard/${tenant.slug}`)
    }
  }

  const handleGoToGlobalDashboard = () => {
    router.push('/dashboard')
  }

  const handleManageTenants = () => {
    router.push('/tenants')
  }

  // Clear search when dropdown closes
  const handleOpenChange = (open: boolean) => {
    if (!open) {
      setSearchQuery('')
    }
  }

  return (
    <DropdownMenu onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={`w-full justify-between text-left font-normal hover:bg-gray-50 ${className}`}
        >
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <div className="h-8 w-8 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
              {currentTenant ? (
                // Find full tenant data to get logo
                (() => {
                  const fullTenant = tenants.find(t => t.id === currentTenant.id)
                  const logoUrl = fullTenant ? getTenantLogoUrl(fullTenant) : null
                  
                  return logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={currentTenant.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        // Fallback to initial letter if image fails to load
                        const target = e.target as HTMLImageElement
                        target.style.display = 'none'
                        const fallback = target.nextElementSibling as HTMLElement
                        if (fallback) fallback.style.display = 'flex'
                      }}
                    />
                  ) : (
                    <span className="text-sm font-medium text-blue-600">
                      {currentTenant.name.charAt(0).toUpperCase()}
                    </span>
                  )
                })()
              ) : (
                <Building className="h-4 w-4 text-blue-600" />
              )}
              {/* Fallback initial letter (hidden by default) */}
              {currentTenant && (
                <span className="text-sm font-medium text-blue-600" style={{ display: 'none' }}>
                  {currentTenant.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-gray-900 truncate">
                {currentTenant ? currentTenant.name : 'Dashboard Global'}
              </p>
              <p className="text-xs text-gray-500 truncate">
                {currentTenant ? `/${currentTenant.slug}` : 'Kelola semua toko'}
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 text-gray-400 flex-shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent className="w-64" align="start">
        <DropdownMenuLabel className="text-xs text-gray-500 uppercase tracking-wider">
          Pilih Toko
        </DropdownMenuLabel>
        
        {/* Search Input */}
        {tenants.length > 3 && (
          <>
            <div className="px-2 py-1">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-gray-400" />
                <Input
                  placeholder="Cari toko..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-7 h-8 text-sm"
                />
              </div>
            </div>
            <DropdownMenuSeparator />
          </>
        )}
        
        {/* Global Dashboard */}
        <DropdownMenuItem
          onClick={handleGoToGlobalDashboard}
          className="flex items-center space-x-2 p-3"
        >
          <div className="h-8 w-8 bg-gray-100 rounded-md flex items-center justify-center">
            <Building className="h-4 w-4 text-gray-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900">Dashboard Global</p>
            <p className="text-xs text-gray-500">Kelola semua toko</p>
          </div>
          {!currentTenant && (
            <Check className="h-4 w-4 text-blue-600" />
          )}
        </DropdownMenuItem>

        {tenants.length > 0 && <DropdownMenuSeparator />}

        {/* Recent Tenants */}
        {!searchQuery && recentTenants.length > 0 && (
          <>
            <DropdownMenuLabel className="text-xs text-gray-500 uppercase tracking-wider">
              Toko Terkini
            </DropdownMenuLabel>
            {recentTenants.slice(0, 3).map((tenantId) => {
              const tenant = tenants.find(t => t.id === tenantId)
              if (!tenant || tenant.id === currentTenant?.id) return null
              
              const logoUrl = getTenantLogoUrl(tenant)
              
              return (
                <DropdownMenuItem
                  key={tenant.id}
                  onClick={() => handleTenantSwitch(tenant)}
                  className="flex items-center space-x-2 p-3"
                >
                  <div className="h-8 w-8 bg-blue-100 rounded-md flex items-center justify-center overflow-hidden">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={tenant.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement
                          target.style.display = 'none'
                          const fallback = target.nextElementSibling as HTMLElement
                          if (fallback) fallback.style.display = 'flex'
                        }}
                      />
                    ) : null}
                    <span 
                      className="text-xs font-medium text-blue-600 w-full h-full flex items-center justify-center"
                      style={{ display: logoUrl ? 'none' : 'flex' }}
                    >
                      {tenant.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {tenant.name}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      /{tenant.slug}
                    </p>
                  </div>
                </DropdownMenuItem>
              )
            })}
            <DropdownMenuSeparator />
          </>
        )}

        {/* All Tenants */}
        {(searchQuery || recentTenants.length === 0) && (
          <DropdownMenuLabel className="text-xs text-gray-500 uppercase tracking-wider">
            {searchQuery ? 'Hasil Pencarian' : 'Semua Toko'}
          </DropdownMenuLabel>
        )}

        {/* Tenant List */}
        {isLoading ? (
          <DropdownMenuItem disabled className="p-3">
            <div className="flex items-center space-x-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600"></div>
              <span className="text-sm text-gray-500">Memuat toko...</span>
            </div>
          </DropdownMenuItem>
        ) : (
          filteredTenants
            .filter(tenant => 
              // If searching, show all results
              // If not searching, exclude recent tenants and current tenant
              searchQuery || 
              (!recentTenants.includes(tenant.id) && tenant.id !== currentTenant?.id)
            )
            .map((tenant) => {
              const logoUrl = getTenantLogoUrl(tenant)
              
              return (
                <DropdownMenuItem
                  key={tenant.id}
                  onClick={() => handleTenantSwitch(tenant)}
                  className="flex items-center space-x-2 p-3"
                >
                  <div className="h-8 w-8 bg-blue-100 rounded-md flex items-center justify-center overflow-hidden">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={tenant.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement
                          target.style.display = 'none'
                          const fallback = target.nextElementSibling as HTMLElement
                          if (fallback) fallback.style.display = 'flex'
                        }}
                      />
                    ) : null}
                    <span 
                      className="text-xs font-medium text-blue-600 w-full h-full flex items-center justify-center"
                      style={{ display: logoUrl ? 'none' : 'flex' }}
                    >
                      {tenant.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {tenant.name}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      /{tenant.slug}
                    </p>
                  </div>
                  {currentTenant?.id === tenant.id && (
                    <Check className="h-4 w-4 text-blue-600" />
                  )}
                </DropdownMenuItem>
              )
            })
        )}

        {filteredTenants.length === 0 && !isLoading && (
          <DropdownMenuItem disabled className="p-3 text-center text-gray-500 text-sm">
            {searchQuery ? 'Toko tidak ditemukan' : 'Belum ada toko'}
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />
        
        {/* Management Actions */}
        <DropdownMenuItem
          onClick={handleManageTenants}
          className="flex items-center justify-between p-3 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
        >
          <div className="flex items-center space-x-2">
            <Plus className="h-4 w-4" />
            <span className="text-sm font-medium">Kelola Toko</span>
          </div>
          <span className="text-xs text-gray-400">⌘K</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}