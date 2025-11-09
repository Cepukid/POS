'use client'

import { useEffect, useState } from 'react'
import { 
  Database,
  Settings,
  Shield,
  Mail,
  Bell,
  Server,
  Key,
  Globe,
  Save,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  Info
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import AdminLayout from '@/components/layout/admin-layout'

import { adminAuthAPI, adminSystemAPI } from '@/lib/admin-api'

interface SystemSettings {
  general: {
    platformName: string
    platformDescription: string
    supportEmail: string
    maintenanceMode: boolean
    registrationEnabled: boolean
    maxUsersPerPlan: number
  }
  email: {
    provider: string
    smtpHost: string
    smtpPort: number
    smtpUser: string
    smtpSecure: boolean
    fromEmail: string
    fromName: string
  }
  security: {
    jwtExpiry: number
    passwordMinLength: number
    enableTwoFactor: boolean
    sessionTimeout: number
    maxLoginAttempts: number
    lockoutDuration: number
  }
  notifications: {
    enableUserWelcome: boolean
    enableSystemAlerts: boolean
    enablePaymentNotifications: boolean
    enableMaintenanceNotifications: boolean
  }
  database: {
    version: string
    size: string
    connections: number
    uptime: string
    lastBackup: string
    autoBackup: boolean
  }
  api: {
    rateLimit: number
    enableApiKeys: boolean
    logRequests: boolean
    enableCors: boolean
    corsOrigins: string
  }
}

interface AdminUser {
  id: string
  name: string
  email: string
  department?: string
  permissions: string[]
}

export default function AdminSystemPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [settings, setSettings] = useState<SystemSettings | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [activeTab, setActiveTab] = useState('general')

  useEffect(() => {
    initializeData()
  }, [])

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

      // Load system settings
      await fetchSystemSettings()
    } catch (err: any) {
      setError('Failed to load admin data')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchSystemSettings = async () => {
    try {
      const response = await adminSystemAPI.getSettings()
      if (response.data.success) {
        setSettings(response.data.data)
      }
    } catch (err: any) {
      setError('Failed to load system settings')
    }
  }

  const handleSave = async () => {
    if (!settings) return

    setIsSaving(true)
    setError('')
    setSuccessMessage('')

    try {
      const response = await adminSystemAPI.updateSettings(settings)
      if (response.data.success) {
        setSuccessMessage('System settings updated successfully')
      }
    } catch (err: any) {
      setError('Failed to update system settings')
    } finally {
      setIsSaving(false)
    }
  }

  const updateSetting = (section: keyof SystemSettings, key: string, value: any) => {
    if (!settings) return
    
    setSettings({
      ...settings,
      [section]: {
        ...settings[section],
        [key]: value
      }
    })
  }

  const tabs = [
    { id: 'general', label: 'General', icon: Settings },
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'database', label: 'Database', icon: Database },
    { id: 'api', label: 'API', icon: Server }
  ]

  if (isLoading) {
    return (
      <AdminLayout admin={admin || undefined}>
        <div className="p-8 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading system settings...</p>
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">System Settings</h1>
            <p className="text-gray-600">
              Configure platform settings and system parameters
            </p>
          </div>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={fetchSystemSettings}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Refresh
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              <Save className="mr-2 h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <Alert className="mb-6" variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {successMessage && (
          <Alert className="mb-6">
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>{successMessage}</AlertDescription>
          </Alert>
        )}

        {settings && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Sidebar Navigation */}
            <div className="lg:col-span-1">
              <Card>
                <CardContent className="p-4">
                  <nav className="space-y-1">
                    {tabs.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                          activeTab === tab.id
                            ? 'bg-red-50 text-red-700 border-r-2 border-red-700'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                        }`}
                      >
                        <tab.icon className={`mr-3 h-4 w-4 ${
                          activeTab === tab.id ? 'text-red-700' : 'text-gray-400'
                        }`} />
                        {tab.label}
                      </button>
                    ))}
                  </nav>
                </CardContent>
              </Card>
            </div>

            {/* Settings Content */}
            <div className="lg:col-span-3 space-y-6">
              {/* General Settings */}
              {activeTab === 'general' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Settings className="mr-2 h-5 w-5" />
                      General Settings
                    </CardTitle>
                    <CardDescription>
                      Basic platform configuration and settings
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Platform Name</Label>
                        <Input
                          value={settings.general.platformName}
                          onChange={(e) => updateSetting('general', 'platformName', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>Support Email</Label>
                        <Input
                          type="email"
                          value={settings.general.supportEmail}
                          onChange={(e) => updateSetting('general', 'supportEmail', e.target.value)}
                        />
                      </div>
                    </div>
                    
                    <div>
                      <Label>Platform Description</Label>
                      <Textarea
                        value={settings.general.platformDescription}
                        onChange={(e) => updateSetting('general', 'platformDescription', e.target.value)}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Maintenance Mode</Label>
                          <p className="text-sm text-gray-500">Disable platform access for maintenance</p>
                        </div>
                        <Switch
                          checked={settings.general.maintenanceMode}
                          onCheckedChange={(checked) => updateSetting('general', 'maintenanceMode', checked)}
                        />
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Registration Enabled</Label>
                          <p className="text-sm text-gray-500">Allow new user registrations</p>
                        </div>
                        <Switch
                          checked={settings.general.registrationEnabled}
                          onCheckedChange={(checked) => updateSetting('general', 'registrationEnabled', checked)}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Email Settings */}
              {activeTab === 'email' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Mail className="mr-2 h-5 w-5" />
                      Email Configuration
                    </CardTitle>
                    <CardDescription>
                      Configure SMTP settings for outgoing emails
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>SMTP Host</Label>
                        <Input
                          value={settings.email.smtpHost}
                          onChange={(e) => updateSetting('email', 'smtpHost', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>SMTP Port</Label>
                        <Input
                          type="number"
                          value={settings.email.smtpPort}
                          onChange={(e) => updateSetting('email', 'smtpPort', parseInt(e.target.value))}
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>From Email</Label>
                        <Input
                          type="email"
                          value={settings.email.fromEmail}
                          onChange={(e) => updateSetting('email', 'fromEmail', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label>From Name</Label>
                        <Input
                          value={settings.email.fromName}
                          onChange={(e) => updateSetting('email', 'fromName', e.target.value)}
                        />
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Secure Connection (TLS/SSL)</Label>
                        <p className="text-sm text-gray-500">Use encrypted connection</p>
                      </div>
                      <Switch
                        checked={settings.email.smtpSecure}
                        onCheckedChange={(checked) => updateSetting('email', 'smtpSecure', checked)}
                      />
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Security Settings */}
              {activeTab === 'security' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Shield className="mr-2 h-5 w-5" />
                      Security Settings
                    </CardTitle>
                    <CardDescription>
                      Configure authentication and security parameters
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>JWT Expiry (hours)</Label>
                        <Input
                          type="number"
                          value={settings.security.jwtExpiry}
                          onChange={(e) => updateSetting('security', 'jwtExpiry', parseInt(e.target.value))}
                        />
                      </div>
                      <div>
                        <Label>Password Min Length</Label>
                        <Input
                          type="number"
                          value={settings.security.passwordMinLength}
                          onChange={(e) => updateSetting('security', 'passwordMinLength', parseInt(e.target.value))}
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>Session Timeout (minutes)</Label>
                        <Input
                          type="number"
                          value={settings.security.sessionTimeout}
                          onChange={(e) => updateSetting('security', 'sessionTimeout', parseInt(e.target.value))}
                        />
                      </div>
                      <div>
                        <Label>Max Login Attempts</Label>
                        <Input
                          type="number"
                          value={settings.security.maxLoginAttempts}
                          onChange={(e) => updateSetting('security', 'maxLoginAttempts', parseInt(e.target.value))}
                        />
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Two-Factor Authentication</Label>
                        <p className="text-sm text-gray-500">Enable 2FA for all users</p>
                      </div>
                      <Switch
                        checked={settings.security.enableTwoFactor}
                        onCheckedChange={(checked) => updateSetting('security', 'enableTwoFactor', checked)}
                      />
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Database Status */}
              {activeTab === 'database' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Database className="mr-2 h-5 w-5" />
                      Database Status
                    </CardTitle>
                    <CardDescription>
                      Database health and backup configuration
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex justify-between">
                        <span className="font-medium">Database Version</span>
                        <Badge variant="outline">{settings.database.version}</Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">Database Size</span>
                        <span className="text-gray-600">{settings.database.size}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">Active Connections</span>
                        <span className="text-gray-600">{settings.database.connections}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-medium">Uptime</span>
                        <span className="text-gray-600">{settings.database.uptime}</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between pt-4 border-t">
                      <div>
                        <Label>Automatic Backups</Label>
                        <p className="text-sm text-gray-500">Daily automatic database backups</p>
                      </div>
                      <Switch
                        checked={settings.database.autoBackup}
                        onCheckedChange={(checked) => updateSetting('database', 'autoBackup', checked)}
                      />
                    </div>
                    
                    <Alert>
                      <Info className="h-4 w-4" />
                      <AlertDescription>
                        Last backup: {new Date(settings.database.lastBackup).toLocaleString()}
                      </AlertDescription>
                    </Alert>
                  </CardContent>
                </Card>
              )}

              {/* API Settings */}
              {activeTab === 'api' && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center">
                      <Server className="mr-2 h-5 w-5" />
                      API Configuration
                    </CardTitle>
                    <CardDescription>
                      API security and rate limiting settings
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Rate Limit (requests per hour)</Label>
                      <Input
                        type="number"
                        value={settings.api.rateLimit}
                        onChange={(e) => updateSetting('api', 'rateLimit', parseInt(e.target.value))}
                      />
                    </div>
                    
                    <div>
                      <Label>CORS Origins</Label>
                      <Textarea
                        placeholder="Comma-separated list of allowed origins"
                        value={settings.api.corsOrigins}
                        onChange={(e) => updateSetting('api', 'corsOrigins', e.target.value)}
                      />
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Enable API Keys</Label>
                          <p className="text-sm text-gray-500">Allow API key authentication</p>
                        </div>
                        <Switch
                          checked={settings.api.enableApiKeys}
                          onCheckedChange={(checked) => updateSetting('api', 'enableApiKeys', checked)}
                        />
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Log API Requests</Label>
                          <p className="text-sm text-gray-500">Log all API requests for monitoring</p>
                        </div>
                        <Switch
                          checked={settings.api.logRequests}
                          onCheckedChange={(checked) => updateSetting('api', 'logRequests', checked)}
                        />
                      </div>
                      
                      <div className="flex items-center justify-between">
                        <div>
                          <Label>Enable CORS</Label>
                          <p className="text-sm text-gray-500">Allow cross-origin requests</p>
                        </div>
                        <Switch
                          checked={settings.api.enableCors}
                          onCheckedChange={(checked) => updateSetting('api', 'enableCors', checked)}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  )
}