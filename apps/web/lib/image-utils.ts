// Utility functions for handling image URLs

/**
 * Builds full image URL from relative path
 * @param relativePath - Relative path from database (e.g., "/api/files/product_images/uuid")
 * @returns Full URL with proper base URL from environment
 */
export function buildImageUrl(relativePath: string | null | undefined): string | null {
  if (!relativePath) return null
  
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  
  // If it's already a full URL (legacy data), return as is
  if (relativePath.startsWith('http')) {
    return relativePath
  }
  
  // If relativePath starts with /api/, we need to handle NEXT_PUBLIC_API_URL properly
  if (relativePath.startsWith('/api/')) {
    // Check if apiUrl already ends with /api
    if (apiUrl.endsWith('/api')) {
      // Remove /api from the beginning of relativePath to avoid duplication
      const pathWithoutApi = relativePath.replace('/api', '')
      return `${apiUrl}${pathWithoutApi}`
    } else {
      // apiUrl doesn't end with /api, so use the full relativePath
      const cleanApiUrl = apiUrl.replace(/\/+$/, '')
      return `${cleanApiUrl}${relativePath}`
    }
  }
  
  // If relativePath starts with /, it's a proper relative path
  if (relativePath.startsWith('/')) {
    const cleanApiUrl = apiUrl.replace(/\/+$/, '')
    return `${cleanApiUrl}${relativePath}`
  }
  
  // Default case - assume it's a relative path missing the leading /
  const cleanApiUrl = apiUrl.replace(/\/+$/, '')
  const cleanPath = relativePath.replace(/^\/+/, '')
  return `${cleanApiUrl}/${cleanPath}`
}

/**
 * Gets file ID from image URL or relative path
 * @param imageUrl - Full URL or relative path
 * @returns File ID for deletion/management
 */
export function extractFileId(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null
  
  // Extract file ID from URL pattern: /api/files/{bucket_type}/{fileId}
  const match = imageUrl.match(/\/api\/files\/[^\/]+\/([^\/\?]+)/)
  return match ? match[1] : null
}

/**
 * Validates if image URL/path is valid
 * @param imagePath - Image URL or relative path
 * @returns boolean indicating if valid
 */
export function isValidImagePath(imagePath: string | null | undefined): boolean {
  if (!imagePath) return false
  
  // Valid patterns:
  // - Relative path: /api/files/{bucket_type}/{fileId}
  // - Full URL: http(s)://domain/api/files/{bucket_type}/{fileId}
  const relativePattern = /^\/api\/files\/[^\/]+\/[^\/\?]+/
  const fullUrlPattern = /^https?:\/\/[^\/]+\/api\/files\/[^\/]+\/[^\/\?]+/
  
  return relativePattern.test(imagePath) || fullUrlPattern.test(imagePath)
}

/**
 * Migrates old full URL to relative path
 * @param imageUrl - Old full URL
 * @returns Relative path for database storage
 */
export function migrateToRelativePath(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null
  
  // If already relative path, return as is
  if (imageUrl.startsWith('/')) return imageUrl
  
  // Extract relative path from full URL
  const match = imageUrl.match(/https?:\/\/[^\/]+(\/api\/files\/.+)/)
  return match ? match[1] : null
}

/**
 * Gets default placeholder image URL
 * @param type - Type of placeholder (product, category, avatar, etc.)
 * @returns Placeholder image URL
 */
export function getPlaceholderImage(type: 'product' | 'category' | 'avatar' | 'tenant' = 'product'): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
  
  const placeholders = {
    product: '/api/placeholders/product-placeholder.png',
    category: '/api/placeholders/category-placeholder.png',
    avatar: '/api/placeholders/avatar-placeholder.png',
    tenant: '/api/placeholders/tenant-placeholder.png'
  }
  
  const placeholderPath = placeholders[type]
  
  // Handle NEXT_PUBLIC_API_URL properly to avoid duplication
  if (apiUrl.endsWith('/api')) {
    // Remove /api from the beginning of placeholderPath to avoid duplication
    const pathWithoutApi = placeholderPath.replace('/api', '')
    return `${apiUrl}${pathWithoutApi}`
  } else {
    // apiUrl doesn't end with /api, so use the full placeholderPath
    const cleanApiUrl = apiUrl.replace(/\/+$/, '')
    return `${cleanApiUrl}${placeholderPath}`
  }
}

/**
 * Image component props helper
 * @param imagePath - Database image path
 * @param fallbackType - Type for placeholder
 * @returns Object with src and fallback for Image component
 */
export function getImageProps(
  imagePath: string | null | undefined,
  fallbackType: 'product' | 'category' | 'avatar' | 'tenant' = 'product'
) {
  const imageUrl = buildImageUrl(imagePath)
  const placeholderUrl = getPlaceholderImage(fallbackType)
  
  return {
    src: imageUrl || placeholderUrl,
    fallback: placeholderUrl,
    alt: `${fallbackType} image`
  }
}