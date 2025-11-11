'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Package, Plus, Edit, Trash2, AlertCircle, Search, Upload, X, Eye, ShoppingCart, RefreshCw, QrCode, TrendingUp, TrendingDown } from 'lucide-react'
import { buildImageUrl } from '@/lib/image-utils'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import DashboardLayout from '@/components/layout/dashboard-layout'
import Barcode from '@/components/ui/barcode'

import { productsAPI, categoriesAPI, tenantsAPI, filesAPI, stockAPI } from '@/lib/api'
import { formatDate, formatCurrency } from '@/lib/utils'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const productSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  description: z.string().optional(),
  sku: z.string().optional(),
  price: z.union([z.number(), z.string()]).pipe(z.coerce.number().min(0, 'Harga tidak boleh negatif')),
  cost: z.union([z.number(), z.string()]).pipe(z.coerce.number().min(0, 'Harga beli tidak boleh negatif')).optional(),
  trackStock: z.boolean().default(false),
  categoryId: z.string().optional(),
})

type ProductForm = z.infer<typeof productSchema>

interface Product {
  id: string
  name: string
  description?: string
  sku?: string
  price: number
  cost?: number
  stock: number
  minStock: number
  trackStock: boolean
  categoryId?: string
  image?: string
  isActive: boolean
  createdAt: string
  category?: {
    id: string
    name: string
    color?: string
    icon?: string
  }
}

interface ProductData {
  products: Product[]
  pagination: {
    page: number
    limit: number
    totalCount: number
    totalPages: number
  }
}

interface Category {
  id: string
  name: string
  color?: string
  icon?: string
  parentId?: string
  children?: Category[]
}

interface Tenant {
  id: string
  name: string
  slug: string
}

export default function ProductsPage() {
  const params = useParams()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [productData, setProductData] = useState<ProductData | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [showProductModal, setShowProductModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  
  // Stock adjustment state
  const [showStockModal, setShowStockModal] = useState(false)
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null)
  const [stockQuantity, setStockQuantity] = useState('')
  const [stockReason, setStockReason] = useState('')
  const [stockType, setStockType] = useState<'ADJUSTMENT' | 'SET'>('ADJUSTMENT')
  const [isAdjustingStock, setIsAdjustingStock] = useState(false)
  
  // Search and filter state
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)

  const form = useForm<ProductForm>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: '',
      description: '',
      sku: '',
      price: 0,
      cost: 0,
      trackStock: false,
      categoryId: '__none__',
    },
  })

  useEffect(() => {
    if (slug) {
      fetchTenantAndData()
    }
  }, [slug])

  useEffect(() => {
    if (tenant) {
      fetchProducts()
    }
  }, [tenant, searchTerm, selectedCategory, currentPage])

  const fetchTenantAndData = async () => {
    try {
      // Get tenant first
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
          
          // Get categories for dropdown
          const categoriesResponse = await categoriesAPI.getByTenant(tenantData.id)
          if (categoriesResponse.data.success) {
            setCategories(categoriesResponse.data.data.categories)
          }
        } else {
          setError('Toko tidak ditemukan')
        }
      }
    } catch (err: any) {
      setError('Gagal memuat data')
    } finally {
      setIsLoading(false)
    }
  }

  const fetchProducts = async () => {
    if (!tenant) return

    try {
      const response = await productsAPI.getByTenant(tenant.id, {
        categoryId: selectedCategory === 'all' ? undefined : selectedCategory,
        search: searchTerm || undefined,
        page: currentPage,
        limit: 20,
      })

      if (response.data.success) {
        setProductData(response.data.data)
      }
    } catch (err: any) {
      setError('Gagal memuat produk')
    }
  }

  const handleImageSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        setError('File harus berupa gambar')
        return
      }
      
      // Validate file size (5MB max)
      if (file.size > 5 * 1024 * 1024) {
        setError('Ukuran file maksimal 5MB')
        return
      }
      
      setImageFile(file)
      
      // Create preview
      const reader = new FileReader()
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const uploadImage = async (): Promise<string | null> => {
    if (!imageFile) return null
    
    try {
      setIsUploadingImage(true)
      const response = await filesAPI.upload(imageFile, 'PRODUCT_IMAGES')
      if (response.data.success) {
        return response.data.data.url
      }
      setError('Gagal upload gambar')
      return null
    } catch (err: any) {
      setError(err.response?.data?.error || 'Gagal upload gambar')
      return null
    } finally {
      setIsUploadingImage(false)
    }
  }

  const onSubmit = async (data: ProductForm) => {
    if (!tenant) return

    setIsSubmitting(true)
    setError('')

    try {
      let imageUrl = editingProduct?.image

      // Upload new image if selected
      if (imageFile) {
        const uploadedUrl = await uploadImage()
        if (uploadedUrl) {
          imageUrl = uploadedUrl
        }
      }

      const productData = {
        ...data,
        image: imageUrl,
        tenantId: tenant.id,
        categoryId: data.categoryId === '__none__' ? undefined : data.categoryId || undefined,
      }

      if (editingProduct) {
        // Update product
        await productsAPI.update(editingProduct.id, productData)
      } else {
        // Create new product
        await productsAPI.create(productData)
      }

      // Reset form and refresh data
      handleCancelModal()
      await fetchProducts()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal menyimpan produk'
      setError(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEdit = (product: Product) => {
    setEditingProduct(product)
    form.reset({
      name: product.name,
      description: product.description || '',
      sku: product.sku || '',
      price: product.price,
      cost: product.cost || 0,
      trackStock: product.trackStock || false,
      categoryId: product.categoryId || '__none__',
    })
    setImagePreview(product.image || null)
    setImageFile(null)
    setShowProductModal(true)
  }

  const handleDelete = async (product: Product) => {
    if (!confirm(`Yakin ingin menghapus produk ${product.name}?`)) return

    try {
      await productsAPI.delete(product.id)
      await fetchProducts()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal menghapus produk'
      setError(errorMessage)
    }
  }

  const handleCancelModal = () => {
    form.reset({
      name: '',
      description: '',
      sku: '',
      price: 0,
      cost: 0,
      trackStock: false,
      categoryId: '__none__',
    })
    setShowProductModal(false)
    setEditingProduct(null)
    setError('')
    setImageFile(null)
    setImagePreview(null)
  }

  // Get flat list of categories for dropdown
  const getFlatCategories = (categories: Category[]): Category[] => {
    let result: Category[] = []
    
    categories.forEach(category => {
      result.push(category)
      if (category.children && category.children.length > 0) {
        result = result.concat(getFlatCategories(category.children))
      }
    })
    
    return result
  }

  const flatCategories = getFlatCategories(categories)

  // Generate SKU based on product name and random number
  const generateSKU = (productName: string) => {
    const cleanName = productName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, '') // Remove special characters
      .replace(/\s+/g, '') // Remove spaces
      .substring(0, 3) // Take first 3 characters
    
    const randomNum = Math.floor(Math.random() * 9000) + 1000 // 4-digit random number
    const timestamp = Date.now().toString().slice(-3) // Last 3 digits of timestamp
    
    return `${cleanName}${randomNum}${timestamp}`
  }

  const handleStockAdjustment = async () => {
    if (!adjustingProduct || !stockQuantity) return

    setIsAdjustingStock(true)
    setError('')

    try {
      const quantity = stockType === 'SET' 
        ? parseInt(stockQuantity) 
        : parseInt(stockQuantity)

      await stockAPI.adjustStock({
        productId: adjustingProduct.id,
        quantity,
        reason: stockReason || undefined,
        type: stockType,
      })

      // Reset modal and refresh products
      setShowStockModal(false)
      setAdjustingProduct(null)
      setStockQuantity('')
      setStockReason('')
      setStockType('ADJUSTMENT')
      await fetchProducts()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal mengubah stok'
      setError(errorMessage)
    } finally {
      setIsAdjustingStock(false)
    }
  }

  const openStockModal = (product: Product) => {
    setAdjustingProduct(product)
    setStockQuantity('')
    setStockReason('')
    setStockType('ADJUSTMENT')
    setShowStockModal(true)
  }

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data produk...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !productData) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <Button onClick={fetchTenantAndData}>Coba Lagi</Button>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout tenant={tenant || undefined}>
      <div className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Kelola Produk</h1>
            <p className="text-gray-600">
              Atur produk dan inventori toko Anda
            </p>
          </div>
          <div className="flex space-x-2">
            <Link href={`/dashboard/${slug}/stock`}>
              <Button variant="outline">
                <TrendingUp className="mr-2 h-4 w-4" />
                Kelola Stok
              </Button>
            </Link>
            <Dialog open={showProductModal} onOpenChange={setShowProductModal}>
              <DialogTrigger asChild>
                <Button onClick={() => {
                  setEditingProduct(null)
                  form.reset({
                    name: '',
                    description: '',
                    sku: '',
                    price: 0,
                    cost: 0,
                    trackStock: false,
                    categoryId: '__none__',
                  })
                  setImageFile(null)
                  setImagePreview(null)
                }}>
                  <Plus className="mr-2 h-4 w-4" />
                  Tambah Produk
                </Button>
              </DialogTrigger>
            </Dialog>
          </div>
        </div>

        {/* Search and Filter */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input
                    placeholder="Cari produk, SKU, atau deskripsi..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="w-full md:w-64">
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger>
                    <SelectValue placeholder="Filter kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua Kategori</SelectItem>
                    {flatCategories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        {productData && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <Package className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Produk</p>
                    <p className="text-2xl font-bold text-gray-900">{productData.pagination.totalCount}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <ShoppingCart className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Stok Tersedia</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {productData.products.filter(p => p.trackStock).reduce((sum, p) => sum + p.stock, 0)}
                    </p>
                    <p className="text-xs text-gray-500">Tracked products only</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-orange-100 rounded-lg">
                    <AlertCircle className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Stok Menipis</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {productData.products.filter(p => p.trackStock && p.stock <= p.minStock).length}
                    </p>
                    <p className="text-xs text-gray-500">Tracked products only</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-purple-100 rounded-lg">
                    <Eye className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Halaman</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {productData.pagination.page} / {Math.max(1, productData.pagination.totalPages)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <Card className="mb-6 border-red-200 bg-red-50">
            <CardContent className="p-4">
              <div className="flex items-center space-x-2 text-red-600">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">{error}</span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Product Modal */}
        <Dialog open={showProductModal} onOpenChange={setShowProductModal}>
          <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'}
              </DialogTitle>
              <DialogDescription>
                {editingProduct 
                  ? 'Update informasi produk' 
                  : 'Tambahkan produk baru ke inventori'
                }
              </DialogDescription>
            </DialogHeader>
            
            {/* Error Alert inside Modal */}
            {error && (
              <div className="flex items-center space-x-2 text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nama Produk</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Nasi Gudeg"
                            {...field}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sku"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>SKU (Opsional)</FormLabel>
                        <div className="flex space-x-2">
                          <FormControl>
                            <Input
                              placeholder="NG001"
                              {...field}
                              disabled={isSubmitting}
                              className="flex-1"
                            />
                          </FormControl>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              const productName = form.getValues('name')
                              if (productName) {
                                field.onChange(generateSKU(productName))
                              } else {
                                setError('Masukkan nama produk terlebih dahulu')
                              }
                            }}
                            disabled={isSubmitting}
                            title="Generate SKU Otomatis"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                        </div>
                        <FormMessage />
                        {/* Barcode Preview */}
                        {form.watch('sku') && (
                          <div className="mt-2 p-2 bg-gray-50 rounded-lg">
                            <div className="text-xs text-gray-600 mb-1">Preview Barcode:</div>
                            <div className="flex justify-center">
                              <Barcode value={form.watch('sku')} className="h-8" />
                            </div>
                          </div>
                        )}
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Deskripsi (Opsional)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Deskripsi produk..."
                          {...field}
                          disabled={isSubmitting}
                          rows={3}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="categoryId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Kategori (Opsional)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={isSubmitting}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Pilih kategori" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="__none__">Tanpa Kategori</SelectItem>
                            {flatCategories.map((category) => (
                              <SelectItem key={category.id} value={category.id}>
                                {category.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Product Image Upload */}
                  <div>
                    <Label>Gambar Produk (Opsional)</Label>
                    <div className="mt-2">
                      {imagePreview ? (
                        <div className="flex items-center space-x-3">
                          <img 
                            src={imagePreview.startsWith('data:') ? imagePreview : (buildImageUrl(imagePreview) || '')} 
                            alt="Product preview" 
                            className="h-16 w-16 object-cover rounded" 
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setImageFile(null)
                              setImagePreview(null)
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center w-full h-20 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                          <div className="flex flex-col items-center justify-center">
                            <Upload className="h-8 w-8 text-gray-400 mb-2" />
                            <p className="text-xs text-gray-500">Upload Gambar</p>
                          </div>
                          <input type="file" className="hidden" accept="image/*" onChange={handleImageSelect} />
                        </label>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="price"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Harga Jual</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="15000"
                            {...field}
                            value={field.value || ''}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="cost"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Harga Beli (Opsional)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="10000"
                            {...field}
                            value={field.value || ''}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Stock Tracking Toggle */}
                <div className="space-y-4 border-t pt-4">
                  <FormField
                    control={form.control}
                    name="trackStock"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">
                            Track Stock Level
                          </FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Enable stock monitoring and automatic deductions when sold. Disable for digital services or unlimited items.
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            disabled={isSubmitting}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  
                  {form.watch('trackStock') && (
                    <div className="text-sm text-blue-600 bg-blue-50 p-3 rounded-lg">
                      <strong>Stock tracking enabled:</strong> This product's stock will be monitored and automatically reduced when sold through POS.
                    </div>
                  )}
                  
                  {!form.watch('trackStock') && (
                    <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
                      <strong>Stock tracking disabled:</strong> This product can be sold without stock limitations (ideal for services or digital products).
                    </div>
                  )}
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelModal}
                    disabled={isSubmitting || isUploadingImage}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting || isUploadingImage}
                  >
                    {isSubmitting || isUploadingImage ? 'Menyimpan...' : (editingProduct ? 'Update' : 'Tambah')}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Stock Adjustment Modal */}
        <Dialog open={showStockModal} onOpenChange={setShowStockModal}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Sesuaikan Stok</DialogTitle>
              <DialogDescription>
                Ubah stok untuk {adjustingProduct?.name}
              </DialogDescription>
            </DialogHeader>
            
            {/* Error Alert inside Modal */}
            {error && (
              <div className="flex items-center space-x-2 text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            {adjustingProduct && (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium">{adjustingProduct.name}</p>
                    <p className="text-sm text-gray-600">Stok saat ini: {adjustingProduct.stock}</p>
                  </div>
                  {adjustingProduct.sku && (
                    <div className="text-xs text-gray-500">
                      SKU: {adjustingProduct.sku}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <Label>Jenis Penyesuaian</Label>
                    <Select value={stockType} onValueChange={(value: 'ADJUSTMENT' | 'SET') => setStockType(value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih jenis" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ADJUSTMENT">Tambah/Kurang (-/+)</SelectItem>
                        <SelectItem value="SET">Set Nilai Absolut</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>
                      {stockType === 'SET' ? 'Stok Baru' : 'Jumlah Perubahan'}
                    </Label>
                    <Input
                      type="number"
                      placeholder={stockType === 'SET' ? '100' : '+10 atau -5'}
                      value={stockQuantity}
                      onChange={(e) => setStockQuantity(e.target.value)}
                      disabled={isAdjustingStock}
                    />
                    {stockType === 'ADJUSTMENT' && (
                      <p className="text-xs text-gray-500 mt-1">
                        Gunakan angka positif untuk menambah, negatif untuk mengurangi
                      </p>
                    )}
                    {stockType === 'SET' && stockQuantity && (
                      <p className="text-xs text-gray-500 mt-1">
                        Stok akan berubah dari {adjustingProduct.stock} menjadi {stockQuantity}
                      </p>
                    )}
                  </div>

                  <div>
                    <Label>Alasan (Opsional)</Label>
                    <Textarea
                      placeholder="Alasan penyesuaian stok..."
                      value={stockReason}
                      onChange={(e) => setStockReason(e.target.value)}
                      disabled={isAdjustingStock}
                      rows={3}
                    />
                  </div>
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowStockModal(false)}
                    disabled={isAdjustingStock}
                  >
                    Batal
                  </Button>
                  <Button
                    onClick={handleStockAdjustment}
                    disabled={isAdjustingStock || !stockQuantity}
                  >
                    {isAdjustingStock ? 'Menyimpan...' : 'Sesuaikan Stok'}
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Products Grid */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Package className="mr-2 h-5 w-5" />
              Daftar Produk ({productData?.pagination.totalCount || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!productData || productData.products.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Package className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>Belum ada produk</p>
                <p className="text-sm">Tambahkan produk pertama untuk mulai berjualan</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {productData.products.map((product) => (
                  <Card key={product.id} className="overflow-hidden">
                    <div className="aspect-square bg-gray-100 relative">
                      {product.image ? (
                        <img 
                          src={buildImageUrl(product.image) || ''} 
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Package className="h-12 w-12 text-gray-400" />
                        </div>
                      )}
                      {product.trackStock && product.stock <= product.minStock && (
                        <div className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-1 rounded">
                          Stok Rendah
                        </div>
                      )}
                    </div>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 mb-1">{product.name}</h3>
                          {product.sku && (
                            <p className="text-xs text-gray-500 mb-1">SKU: {product.sku}</p>
                          )}
                          {product.category && (
                            <div className="flex items-center space-x-1 mb-2">
                              <div 
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: product.category.color || '#3B82F6' }}
                              />
                              <span className="text-xs text-gray-600">{product.category.name}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <div className="space-y-1 mb-3">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-gray-600">Harga:</span>
                          <span className="font-semibold text-green-600">{formatCurrency(product.price)}</span>
                        </div>
                        {product.trackStock && (
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Stok:</span>
                            <span className={`font-semibold ${product.stock <= product.minStock ? 'text-red-600' : 'text-gray-900'}`}>
                              {product.stock}
                            </span>
                          </div>
                        )}
                      </div>
                      
                      {/* Barcode */}
                      {product.sku && (
                        <div className="mb-3">
                          <div className="flex items-center justify-center">
                            <Barcode value={product.sku} className="max-w-full h-12" />
                          </div>
                        </div>
                      )}

                      <div className="flex space-x-1">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(product)}
                          className="flex-1"
                        >
                          <Edit className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                        {product.trackStock && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openStockModal(product)}
                            title="Sesuaikan Stok"
                          >
                            <TrendingUp className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(product)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Pagination */}
            {productData && productData.pagination.totalCount > 0 && productData.pagination.totalPages > 1 && (
              <div className="flex items-center justify-center space-x-2 mt-6">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(currentPage - 1)}
                  disabled={currentPage === 1}
                >
                  Sebelumnya
                </Button>
                <span className="text-sm text-gray-600">
                  Halaman {currentPage} dari {Math.max(1, productData.pagination.totalPages)}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(currentPage + 1)}
                  disabled={currentPage === productData.pagination.totalPages}
                >
                  Selanjutnya
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}