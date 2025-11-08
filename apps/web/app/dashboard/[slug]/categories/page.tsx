'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Package, Plus, Edit, Trash2, AlertCircle, FolderOpen, Upload, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Textarea } from '@/components/ui/textarea'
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

import { categoriesAPI, tenantsAPI, filesAPI } from '@/lib/api'
import { formatDate } from '@/lib/utils'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const categorySchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Color harus format hex (#FFFFFF)').optional(),
  parentId: z.string().optional(),
})

type CategoryForm = z.infer<typeof categorySchema>

interface Category {
  id: string
  name: string
  description?: string
  icon?: string
  color?: string
  parentId?: string
  parent?: Category
  children?: Category[]
  productCount: number
  sortOrder: number
  createdAt: string
}

interface CategoryData {
  categories: Category[]
  totalCount: number
  rootCount: number
}

interface Tenant {
  id: string
  name: string
  slug: string
}

// Predefined color palette
const colorPalette = [
  '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
  '#06B6D4', '#84CC16', '#F97316', '#EC4899', '#6366F1',
  '#14B8A6', '#F59E0B', '#EF4444', '#8B5CF6', '#10B981'
]

export default function CategoriesPage() {
  const params = useParams()
  const slug = params.slug as string
  
  const [tenant, setTenant] = useState<Tenant | null>(null)
  const [categoryData, setCategoryData] = useState<CategoryData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [iconFile, setIconFile] = useState<File | null>(null)
  const [iconPreview, setIconPreview] = useState<string | null>(null)
  const [isUploadingIcon, setIsUploadingIcon] = useState(false)

  const form = useForm<CategoryForm>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      description: '',
      color: colorPalette[0],
      parentId: '__none__',
    },
  })

  useEffect(() => {
    if (slug) {
      fetchTenantAndCategories()
    }
  }, [slug])

  const fetchTenantAndCategories = async () => {
    try {
      // Get tenant first
      const tenantsResponse = await tenantsAPI.getAll()
      if (tenantsResponse.data.success) {
        const tenantData = tenantsResponse.data.data.find((t: any) => t.slug === slug)
        if (tenantData) {
          setTenant(tenantData)
          
          // Get categories for this tenant
          const categoriesResponse = await categoriesAPI.getByTenant(tenantData.id)
          if (categoriesResponse.data.success) {
            setCategoryData(categoriesResponse.data.data)
          }
        } else {
          setError('Toko tidak ditemukan')
        }
      }
    } catch (err: any) {
      setError('Gagal memuat data kategori')
    } finally {
      setIsLoading(false)
    }
  }

  const handleIconSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        setError('File harus berupa gambar')
        return
      }
      
      // Validate file size (2MB max)
      if (file.size > 2 * 1024 * 1024) {
        setError('Ukuran file maksimal 2MB')
        return
      }
      
      setIconFile(file)
      
      // Create preview
      const reader = new FileReader()
      reader.onload = (e) => {
        setIconPreview(e.target?.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const uploadIcon = async (): Promise<string | null> => {
    if (!iconFile) return null
    
    try {
      setIsUploadingIcon(true)
      console.log('Uploading icon:', iconFile.name, iconFile.size, iconFile.type)
      const response = await filesAPI.upload(iconFile, 'CATEGORY_ICONS')
      console.log('Upload response:', response.data)
      if (response.data.success) {
        return response.data.data.url
      }
      setError('Gagal upload icon')
      return null
    } catch (err: any) {
      console.error('Icon upload failed:', err)
      setError(err.response?.data?.error || 'Gagal upload icon')
      return null
    } finally {
      setIsUploadingIcon(false)
    }
  }

  const onSubmit = async (data: CategoryForm) => {
    if (!tenant) return

    setIsSubmitting(true)
    setError('')

    try {
      let iconUrl = editingCategory?.icon

      // Upload new icon if selected
      if (iconFile) {
        const uploadedUrl = await uploadIcon()
        if (uploadedUrl) {
          iconUrl = uploadedUrl
        }
      }

      const categoryData = {
        ...data,
        icon: iconUrl,
        tenantId: tenant.id,
        description: data.description || undefined,
        color: data.color || undefined,
        parentId: data.parentId === '__none__' ? undefined : data.parentId || undefined,
      }

      if (editingCategory) {
        // Update category
        await categoriesAPI.update(editingCategory.id, {
          name: categoryData.name,
          description: categoryData.description,
          icon: categoryData.icon,
          color: categoryData.color,
          parentId: categoryData.parentId,
        })
      } else {
        // Create new category
        await categoriesAPI.create(categoryData)
      }

      // Reset form and refresh data
      handleCancelModal()
      await fetchTenantAndCategories()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal menyimpan data kategori'
      setError(errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEdit = (category: Category) => {
    setEditingCategory(category)
    form.reset({
      name: category.name,
      description: category.description || '',
      color: category.color || colorPalette[0],
      parentId: category.parentId || '__none__',
    })
    setIconPreview(category.icon || null)
    setIconFile(null)
    setShowCategoryModal(true)
  }

  const handleDelete = async (category: Category) => {
    if (!confirm(`Yakin ingin menghapus kategori ${category.name}?`)) return

    try {
      await categoriesAPI.delete(category.id)
      await fetchTenantAndCategories()
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Gagal menghapus kategori'
      setError(errorMessage)
    }
  }

  const handleCancelModal = () => {
    form.reset({
      name: '',
      description: '',
      color: colorPalette[0],
      parentId: '__none__',
    })
    setShowCategoryModal(false)
    setEditingCategory(null)
    setError('')
    setIconFile(null)
    setIconPreview(null)
  }

  // Get flat list of categories for parent selection
  const getFlatCategories = (categories: Category[], level = 0): Array<Category & { level: number }> => {
    let result: Array<Category & { level: number }> = []
    
    categories.forEach(category => {
      result.push({ ...category, level })
      if (category.children && category.children.length > 0) {
        result = result.concat(getFlatCategories(category.children, level + 1))
      }
    })
    
    return result
  }

  const flatCategories = categoryData ? getFlatCategories(categoryData.categories) : []

  // Render category tree
  const renderCategory = (category: Category, level = 0) => (
    <div key={category.id} className={`${level > 0 ? 'ml-6 border-l-2 border-gray-200 pl-4' : ''}`}>
      <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 mb-2">
        <div className="flex items-center space-x-3">
          {category.icon ? (
            <img 
              src={category.icon.startsWith('http') ? category.icon : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'}${category.icon.replace('/api', '')}`} 
              alt={category.name} 
              className="h-8 w-8 object-cover rounded" 
            />
          ) : (
            <div 
              className="h-8 w-8 rounded flex items-center justify-center"
              style={{ backgroundColor: category.color || '#3B82F6' }}
            >
              <FolderOpen className="h-4 w-4 text-white" />
            </div>
          )}
          <div>
            <p className="font-medium text-gray-900">{category.name}</p>
            <p className="text-sm text-gray-600">
              {category.productCount} produk • Dibuat {formatDate(category.createdAt)}
            </p>
            {category.description && (
              <p className="text-xs text-gray-500 mt-1">{category.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleEdit(category)}
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleDelete(category)}
            className="text-red-600 hover:text-red-700"
            disabled={category.productCount > 0 || (category.children && category.children.length > 0)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {category.children && category.children.map(child => 
        renderCategory(child, level + 1)
      )}
    </div>
  )

  if (isLoading) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data kategori...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error && !categoryData) {
    return (
      <DashboardLayout tenant={tenant || undefined}>
        <div className="p-6 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <p className="text-red-600 mb-4">{error}</p>
            <Button onClick={fetchTenantAndCategories}>Coba Lagi</Button>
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
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Kelola Kategori</h1>
            <p className="text-gray-600">
              Organisir produk dengan kategori dan sub-kategori
            </p>
          </div>
          <Dialog open={showCategoryModal} onOpenChange={setShowCategoryModal}>
            <DialogTrigger asChild>
              <Button onClick={() => {
                setEditingCategory(null)
                form.reset({
                  name: '',
                  description: '',
                  color: colorPalette[0],
                  parentId: '__none__',
                })
                setIconFile(null)
                setIconPreview(null)
              }}>
                <Plus className="mr-2 h-4 w-4" />
                Tambah Kategori
              </Button>
            </DialogTrigger>
          </Dialog>
        </div>

        {/* Stats */}
        {categoryData && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <FolderOpen className="h-6 w-6 text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total Kategori</p>
                    <p className="text-2xl font-bold text-gray-900">{categoryData.totalCount}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <Package className="h-6 w-6 text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Kategori Utama</p>
                    <p className="text-2xl font-bold text-gray-900">{categoryData.rootCount}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center">
                  <div className="p-3 bg-orange-100 rounded-lg">
                    <FolderOpen className="h-6 w-6 text-orange-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Sub Kategori</p>
                    <p className="text-2xl font-bold text-gray-900">{categoryData.totalCount - categoryData.rootCount}</p>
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

        {/* Category Modal Dialog */}
        <Dialog open={showCategoryModal} onOpenChange={setShowCategoryModal}>
          <DialogContent className="sm:max-w-[600px]">
            <DialogHeader>
              <DialogTitle>
                {editingCategory ? 'Edit Kategori' : 'Tambah Kategori Baru'}
              </DialogTitle>
              <DialogDescription>
                {editingCategory 
                  ? 'Update informasi kategori' 
                  : 'Buat kategori baru untuk mengorganisir produk'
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
                        <FormLabel>Nama Kategori</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Makanan & Minuman"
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
                    name="parentId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Kategori Induk (Opsional)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value} disabled={isSubmitting}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Pilih kategori induk" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="__none__">Tidak ada (Kategori Utama)</SelectItem>
                            {flatCategories
                              .filter(cat => cat.id !== editingCategory?.id) // Prevent self-parent
                              .map((category) => (
                                <SelectItem key={category.id} value={category.id}>
                                  {'—'.repeat(category.level)} {category.name}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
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
                          placeholder="Deskripsi kategori..."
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
                  {/* Icon Upload */}
                  <div>
                    <Label>Icon Kategori (Opsional)</Label>
                    <div className="mt-2">
                      {iconPreview ? (
                        <div className="flex items-center space-x-3">
                          <img 
                            src={iconPreview.startsWith('http') || iconPreview.startsWith('data:') ? iconPreview : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'}${iconPreview.replace('/api', '')}`} 
                            alt="Icon preview" 
                            className="h-12 w-12 object-cover rounded" 
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setIconFile(null)
                              setIconPreview(null)
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center w-full h-16 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                          <div className="flex flex-col items-center justify-center">
                            <Upload className="h-6 w-6 text-gray-400 mb-1" />
                            <p className="text-xs text-gray-500">Upload Icon</p>
                          </div>
                          <input type="file" className="hidden" accept="image/*" onChange={handleIconSelect} />
                        </label>
                      )}
                    </div>
                  </div>

                  {/* Color Picker */}
                  <FormField
                    control={form.control}
                    name="color"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Warna Kategori</FormLabel>
                        <FormControl>
                          <div className="space-y-2">
                            <Input
                              type="color"
                              {...field}
                              disabled={isSubmitting}
                              className="h-12"
                            />
                            <div className="grid grid-cols-5 gap-2">
                              {colorPalette.map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  className={`h-8 w-8 rounded border-2 ${
                                    field.value === color ? 'border-gray-900' : 'border-gray-300'
                                  }`}
                                  style={{ backgroundColor: color }}
                                  onClick={() => field.onChange(color)}
                                />
                              ))}
                            </div>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCancelModal}
                    disabled={isSubmitting || isUploadingIcon}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting || isUploadingIcon}
                  >
                    {isSubmitting || isUploadingIcon ? 'Menyimpan...' : (editingCategory ? 'Update' : 'Tambah')}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Categories List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Package className="mr-2 h-5 w-5" />
              Daftar Kategori ({categoryData?.totalCount || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!categoryData || categoryData.categories.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <FolderOpen className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p>Belum ada kategori</p>
                <p className="text-sm">Buat kategori pertama untuk mengorganisir produk</p>
              </div>
            ) : (
              <div className="space-y-2">
                {categoryData.categories.map(category => renderCategory(category))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}