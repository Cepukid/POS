'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Store, Menu } from 'lucide-react'
import { isAuthenticated, getUser } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import Sidebar from './sidebar'

interface DashboardLayoutProps {
  children: React.ReactNode
  tenant?: {
    id: string
    name: string
    slug: string
  }
}

export default function DashboardLayout({ children, tenant }: DashboardLayoutProps) {
  const [isLoading, setIsLoading] = useState(true)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const router = useRouter()

  useEffect(() => {
    if (!isAuthenticated()) {
      router.push('/login')
      return
    }
    setIsLoading(false)
  }, [router])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Mobile menu overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-gray-600 bg-opacity-75" onClick={() => setIsMobileMenuOpen(false)} />
        </div>
      )}

      <Sidebar 
        tenant={tenant} 
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />
      
      <main className="flex-1 overflow-auto lg:ml-0">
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
              <Store className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium">POS SIP</span>
            </div>
          </div>
        </div>

        {/* Page Content */}
        {children}
      </main>
    </div>
  )
}