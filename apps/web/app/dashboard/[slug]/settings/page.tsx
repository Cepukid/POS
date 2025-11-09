'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { 
  Settings, 
  Store, 
  CreditCard, 
  Bell, 
  Receipt, 
  Printer,
  Save,
  Mail,
  Phone,
  MapPin,
  Building,
  Clock,
  DollarSign,
  Percent,
  Image as ImageIcon
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import DashboardLayout from '@/components/layout/dashboard-layout'

import { tenantsAPI, filesAPI } from '@/lib/api'

interface Tenant {
  id: string
  name: string
  slug: string
  email?: string
  phone?: string
  address?: string
  settings?: {
    logo?: string
    currency?: string
    timezone?: string
    taxEnabled?: boolean
    taxRate?: number
    discountEnabled?: boolean
    maxDiscount?: number
    paymentMethods?: string[]
    receiptFooter?: string
    notifications?: {
      lowStock?: boolean
      newOrders?: boolean
      dailyReport?: boolean
    }
    pos?: {
      showStockAlert?: boolean
      allowNegativeStock?: boolean
      autoGenerateSku?: boolean
      defaultPaymentMethod?: string
    }
  }
}

interface PaymentMethod {
  id: string
  name: string
  enabled: boolean
  icon?: string
}

const defaultPaymentMethods: PaymentMethod[] = [
  { id: 'CASH', name: 'Cash', enabled: true },
  { id: 'CARD', name: 'Debit/Credit Card', enabled: true },
  { id: 'QRIS', name: 'QRIS', enabled: true },
  { id: 'TRANSFER', name: 'Bank Transfer', enabled: false },
  { id: 'E_WALLET', name: 'E-Wallet', enabled: false },
]

export default function SettingsPage() {
  const params = useParams()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  
  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    currency: 'IDR',
    timezone: 'Asia/Jakarta',
    taxEnabled: false,
    taxRate: 10,
    discountEnabled: true,
    maxDiscount: 50,
    receiptFooter: '',
    showStockAlert: true,
    allowNegativeStock: false,
    autoGenerateSku: true,
    defaultPaymentMethod: 'CASH',
    notifications: {
      lowStock: true,
      newOrders: true,
      dailyReport: false,
    }
  })
  
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(defaultPaymentMethods)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [isUploadingLogo, setIsUploadingLogo] = useState(false)

  useEffect(() => {
    if (slug) {
      fetchTenant()
    }
  }, [slug])

  const fetchTenant = async () => {
    try {
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
          
          // Populate form with existing data
          setFormData({
            name: tenantData.name || '',
            email: tenantData.email || '',
            phone: tenantData.phone || '',
            address: tenantData.address || '',
            currency: tenantData.settings?.currency || 'IDR',
            timezone: tenantData.settings?.timezone || 'Asia/Jakarta',
            taxEnabled: tenantData.settings?.taxEnabled || false,
            taxRate: tenantData.settings?.taxRate || 10,
            discountEnabled: tenantData.settings?.discountEnabled !== false,
            maxDiscount: tenantData.settings?.maxDiscount || 50,
            receiptFooter: tenantData.settings?.receiptFooter || '',
            showStockAlert: tenantData.settings?.pos?.showStockAlert !== false,
            allowNegativeStock: tenantData.settings?.pos?.allowNegativeStock || false,
            autoGenerateSku: tenantData.settings?.pos?.autoGenerateSku !== false,
            defaultPaymentMethod: tenantData.settings?.pos?.defaultPaymentMethod || 'CASH',
            notifications: {
              lowStock: tenantData.settings?.notifications?.lowStock !== false,
              newOrders: tenantData.settings?.notifications?.newOrders !== false,
              dailyReport: tenantData.settings?.notifications?.dailyReport || false,
            }
          })
          
          // Set payment methods
          if (tenantData.settings?.paymentMethods) {
            const updatedMethods = defaultPaymentMethods.map(method => ({
              ...method,
              enabled: tenantData.settings.paymentMethods.includes(method.id)
            }))
            setPaymentMethods(updatedMethods)
          }
          
          // Set logo preview
          if (tenantData.settings?.logo) {
            // Check if it's already a full URL or needs API base
            const logoUrl = tenantData.settings.logo.startsWith('http') 
              ? tenantData.settings.logo 
              : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'}${tenantData.settings.logo.replace('/api', '/api')}`
            setLogoPreview(logoUrl)
          }
        } else {
          setError('Toko tidak ditemukan')
        }
      }
    } catch (err: any) {
      setError('Gagal memuat data toko')
    } finally {
      setIsLoading(false)
    }
  }

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 2 * 1024 * 1024) { // 2MB limit
        setError('Ukuran file logo maksimal 2MB')
        return
      }
      
      setLogoFile(file)
      
      // Create preview
      const reader = new FileReader()
      reader.onload = (e) => {
        setLogoPreview(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const uploadLogo = async () => {
    if (!logoFile) return null
    
    setIsUploadingLogo(true)
    try {
      const response = await filesAPI.upload(logoFile, 'tenant_logos')
      if (response.data.success) {
        return response.data.data.url
      }
    } catch (err: any) {
      console.error('Logo upload error:', err)
      setError('Gagal mengupload logo')
    } finally {
      setIsUploadingLogo(false)
    }
    return null
  }

  const handleSave = async () => {
    if (!tenant) return
    
    setIsSaving(true)
    setError('')
    setSuccess('')
    
    try {
      // Upload logo if new file is selected
      let logoUrl = tenant.settings?.logo
      if (logoFile) {
        logoUrl = await uploadLogo()
        if (!logoUrl) {
          setIsSaving(false)
          return
        }
      }
      
      // Prepare settings object
      const settings = {
        logo: logoUrl,
        currency: formData.currency,
        timezone: formData.timezone,
        taxEnabled: formData.taxEnabled,
        taxRate: formData.taxRate,
        discountEnabled: formData.discountEnabled,
        maxDiscount: formData.maxDiscount,
        paymentMethods: paymentMethods.filter(pm => pm.enabled).map(pm => pm.id),
        receiptFooter: formData.receiptFooter,
        notifications: formData.notifications,
        pos: {
          showStockAlert: formData.showStockAlert,
          allowNegativeStock: formData.allowNegativeStock,
          autoGenerateSku: formData.autoGenerateSku,
          defaultPaymentMethod: formData.defaultPaymentMethod,
        }
      }
      
      // Update tenant
      await tenantsAPI.update(tenant.id, {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        address: formData.address,
        settings
      })
      
      setSuccess('Pengaturan toko berhasil disimpan')
      await fetchTenant() // Refresh data
      
    } catch (err: any) {
      setError(err.response?.data?.error || 'Gagal menyimpan pengaturan')
    } finally {
      setIsSaving(false)
    }
  }

  const handlePaymentMethodToggle = (methodId: string, enabled: boolean) => {
    setPaymentMethods(prev =>
      prev.map(method =>
        method.id === methodId ? { ...method, enabled } : method
      )
    )
  }

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat pengaturan...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !tenant) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <Button onClick={fetchTenant}>Coba Lagi</Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout tenant={tenant || undefined}>
      <div className="p-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Pengaturan Toko</h1>
            <p className="text-gray-600">
              Kelola konfigurasi toko dan metode pembayaran untuk aplikasi POS mobile
            </p>
          </div>
          <Button 
            onClick={handleSave} 
            disabled={isSaving || isUploadingLogo}
            className="min-w-[120px]"
          >
            {isSaving ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Menyimpan...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Simpan
              </>
            )}
          </Button>
        </div>

        {/* Status Messages */}
        {error && (
          <Card className="mb-6 border-red-200 bg-red-50">
            <CardContent className="p-4">
              <p className="text-red-600 text-sm">{error}</p>
            </CardContent>
          </Card>
        )}

        {success && (
          <Card className="mb-6 border-green-200 bg-green-50">
            <CardContent className="p-4">
              <p className="text-green-600 text-sm">{success}</p>
            </CardContent>
          </Card>
        )}

        <div className="space-y-6">
          {/* Store Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Store className="mr-2 h-5 w-5" />
                Informasi Toko
              </CardTitle>
              <CardDescription>
                Informasi dasar tentang toko yang akan ditampilkan di aplikasi POS
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Logo Upload */}
              <div>
                <Label>Logo Toko</Label>
                <div className="mt-2 flex items-center space-x-4">
                  {logoPreview ? (
                    <div className="w-20 h-20 border border-gray-300 rounded-lg overflow-hidden">
                      <img
                        src={logoPreview}
                        alt="Logo preview"
                        className="w-full h-full object-contain bg-gray-50"
                      />
                    </div>
                  ) : (
                    <div className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center bg-gray-50">
                      <ImageIcon className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                  <div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoChange}
                      className="hidden"
                      id="logo-upload"
                    />
                    <label htmlFor="logo-upload">
                      <Button variant="outline" size="sm" asChild>
                        <span className="cursor-pointer">
                          {logoPreview ? 'Ganti Logo' : 'Upload Logo'}
                        </span>
                      </Button>
                    </label>
                    <p className="text-xs text-gray-500 mt-1">
                      Format: PNG, JPG, JPEG. Maksimal 2MB
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Nama Toko *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Nama toko Anda"
                  />
                </div>
                
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="email@toko.com"
                  />
                </div>
                
                <div>
                  <Label htmlFor="phone">Nomor Telepon</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="08xxxxxxxxx"
                  />
                </div>
                
                <div>
                  <Label>Zona Waktu</Label>
                  <Select
                    value={formData.timezone}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, timezone: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Asia/Jakarta">WIB (Jakarta)</SelectItem>
                      <SelectItem value="Asia/Makassar">WITA (Makassar)</SelectItem>
                      <SelectItem value="Asia/Jayapura">WIT (Jayapura)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="address">Alamat</Label>
                <Textarea
                  id="address"
                  value={formData.address}
                  onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                  placeholder="Alamat lengkap toko"
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {/* Payment Methods */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <CreditCard className="mr-2 h-5 w-5" />
                Metode Pembayaran
              </CardTitle>
              <CardDescription>
                Aktifkan metode pembayaran yang tersedia di aplikasi POS mobile
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {paymentMethods.map((method) => (
                  <div key={method.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{method.name}</p>
                      <p className="text-sm text-gray-500">{method.id}</p>
                    </div>
                    <Switch
                      checked={method.enabled}
                      onCheckedChange={(checked) => handlePaymentMethodToggle(method.id, checked)}
                    />
                  </div>
                ))}
              </div>
              
              <div className="mt-4">
                <Label>Metode Pembayaran Default</Label>
                <Select
                  value={formData.defaultPaymentMethod}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, defaultPaymentMethod: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {paymentMethods.filter(m => m.enabled).map((method) => (
                      <SelectItem key={method.id} value={method.id}>
                        {method.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Tax & Discount Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Percent className="mr-2 h-5 w-5" />
                Pajak & Diskon
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Aktifkan Pajak</Label>
                  <p className="text-sm text-gray-500">Tambahkan pajak otomatis ke setiap transaksi</p>
                </div>
                <Switch
                  checked={formData.taxEnabled}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, taxEnabled: checked }))}
                />
              </div>
              
              {formData.taxEnabled && (
                <div>
                  <Label htmlFor="taxRate">Rate Pajak (%)</Label>
                  <Input
                    id="taxRate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={formData.taxRate}
                    onChange={(e) => setFormData(prev => ({ ...prev, taxRate: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
              )}

              <Separator />

              <div className="flex items-center justify-between">
                <div>
                  <Label>Aktifkan Diskon</Label>
                  <p className="text-sm text-gray-500">Izinkan staff memberikan diskon</p>
                </div>
                <Switch
                  checked={formData.discountEnabled}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, discountEnabled: checked }))}
                />
              </div>
              
              {formData.discountEnabled && (
                <div>
                  <Label htmlFor="maxDiscount">Maksimal Diskon (%)</Label>
                  <Input
                    id="maxDiscount"
                    type="number"
                    min="0"
                    max="100"
                    value={formData.maxDiscount}
                    onChange={(e) => setFormData(prev => ({ ...prev, maxDiscount: parseFloat(e.target.value) || 0 }))}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* POS Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Receipt className="mr-2 h-5 w-5" />
                Pengaturan POS Mobile
              </CardTitle>
              <CardDescription>
                Konfigurasi khusus untuk aplikasi POS mobile
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Alert Stok Menipis</Label>
                      <p className="text-sm text-gray-500">Tampilkan notifikasi stok rendah</p>
                    </div>
                    <Switch
                      checked={formData.showStockAlert}
                      onCheckedChange={(checked) => setFormData(prev => ({ ...prev, showStockAlert: checked }))}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Izinkan Stok Negatif</Label>
                      <p className="text-sm text-gray-500">Jual produk meski stok habis</p>
                    </div>
                    <Switch
                      checked={formData.allowNegativeStock}
                      onCheckedChange={(checked) => setFormData(prev => ({ ...prev, allowNegativeStock: checked }))}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Auto Generate SKU</Label>
                      <p className="text-sm text-gray-500">Buat kode SKU otomatis</p>
                    </div>
                    <Switch
                      checked={formData.autoGenerateSku}
                      onCheckedChange={(checked) => setFormData(prev => ({ ...prev, autoGenerateSku: checked }))}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Receipt Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Receipt className="mr-2 h-5 w-5" />
                Pengaturan Struk
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div>
                <Label htmlFor="receiptFooter">Footer Struk</Label>
                <Textarea
                  id="receiptFooter"
                  value={formData.receiptFooter}
                  onChange={(e) => setFormData(prev => ({ ...prev, receiptFooter: e.target.value }))}
                  placeholder="Terima kasih atas kunjungan Anda!"
                  rows={3}
                />
                <p className="text-sm text-gray-500 mt-1">
                  Teks yang akan ditampilkan di bagian bawah struk
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Notification Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Bell className="mr-2 h-5 w-5" />
                Notifikasi
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Notifikasi Stok Menipis</Label>
                  <p className="text-sm text-gray-500">Terima pemberitahuan ketika stok menipis</p>
                </div>
                <Switch
                  checked={formData.notifications.lowStock}
                  onCheckedChange={(checked) => setFormData(prev => ({ 
                    ...prev, 
                    notifications: { ...prev.notifications, lowStock: checked }
                  }))}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label>Notifikasi Transaksi Baru</Label>
                  <p className="text-sm text-gray-500">Terima pemberitahuan untuk setiap transaksi baru</p>
                </div>
                <Switch
                  checked={formData.notifications.newOrders}
                  onCheckedChange={(checked) => setFormData(prev => ({ 
                    ...prev, 
                    notifications: { ...prev.notifications, newOrders: checked }
                  }))}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label>Laporan Harian</Label>
                  <p className="text-sm text-gray-500">Terima ringkasan penjualan harian</p>
                </div>
                <Switch
                  checked={formData.notifications.dailyReport}
                  onCheckedChange={(checked) => setFormData(prev => ({ 
                    ...prev, 
                    notifications: { ...prev.notifications, dailyReport: checked }
                  }))}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}