import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { getFile, uploadFile, deleteFile, BUCKETS } from '../lib/storage'

const files = new Hono()

// Upload file endpoint
files.post('/upload/:bucketType', requireAuth, async (c) => {
  try {
    const bucketTypeParam = c.req.param('bucketType')
    
    // Map frontend bucket names to backend BUCKET keys
    const bucketMapping: Record<string, keyof typeof BUCKETS> = {
      'product_images': 'PRODUCT_IMAGES',
      'category_icons': 'CATEGORY_ICONS', 
      'tenant_logos': 'TENANT_LOGOS',
      'user_avatars': 'USER_AVATARS',
    }
    
    const bucketType = bucketMapping[bucketTypeParam]
    
    if (!bucketType || !BUCKETS[bucketType]) {
      return c.json({ error: 'Invalid bucket type' }, 400)
    }
    
    const formData = await c.req.formData()
    const file = formData.get('file') as File
    
    if (!file) {
      return c.json({ error: 'No file provided' }, 400)
    }
    
    // Validate file type (images only for now)
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      return c.json({ error: 'Invalid file type. Only images are allowed.' }, 400)
    }
    
    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024 // 5MB
    if (file.size > maxSize) {
      return c.json({ error: 'File too large. Maximum size is 5MB.' }, 400)
    }
    
    // Convert file to buffer
    const buffer = await file.arrayBuffer()
    const fileBuffer = Buffer.from(buffer)
    
    // Upload file
    const result = await uploadFile(
      fileBuffer,
      bucketType,
      file.name,
      {
        'uploaded-by': c.get('user')?.id || 'unknown',
        'uploaded-at': new Date().toISOString(),
      }
    )
    
    return c.json({
      success: true,
      data: {
        fileId: result.fileId,
        url: result.relativePath,
        originalName: file.name,
        size: file.size,
        type: file.type,
      },
    })
  } catch (error) {
    console.error('Upload error:', error)
    return c.json({ error: 'Failed to upload file' }, 500)
  }
})

// Serve file through masked URL
files.get('/:bucketType/:fileId', async (c) => {
  try {
    const bucketTypeParam = c.req.param('bucketType')
    const fileId = c.req.param('fileId')
    
    // Map frontend bucket names to backend BUCKET keys
    const bucketMapping: Record<string, keyof typeof BUCKETS> = {
      'product_images': 'PRODUCT_IMAGES',
      'category_icons': 'CATEGORY_ICONS',
      'tenant_logos': 'TENANT_LOGOS', 
      'user_avatars': 'USER_AVATARS',
    }
    
    const bucketType = bucketMapping[bucketTypeParam]
    
    if (!bucketType || !BUCKETS[bucketType]) {
      return c.json({ error: 'Invalid bucket type' }, 404)
    }
    
    const { stream, metadata } = await getFile(bucketType, fileId)
    
    // Set appropriate headers
    c.header('Content-Type', metadata.contentType)
    c.header('Content-Length', metadata.size.toString())
    c.header('Cache-Control', 'public, max-age=31536000') // 1 year cache
    c.header('ETag', fileId)
    
    if (metadata.originalName) {
      c.header('Content-Disposition', `inline; filename="${metadata.originalName}"`)
    }
    
    // Return stream
    return new Response(stream, {
      headers: {
        'Content-Type': metadata.contentType,
        'Content-Length': metadata.size.toString(),
        'Cache-Control': 'public, max-age=31536000',
        'ETag': fileId,
      },
    })
  } catch (error) {
    console.error('Serve file error:', error)
    return c.json({ error: 'File not found' }, 404)
  }
})

// Delete file endpoint
files.delete('/:bucketType/:fileId', requireAuth, async (c) => {
  try {
    const bucketTypeParam = c.req.param('bucketType')
    const fileId = c.req.param('fileId')
    
    // Map frontend bucket names to backend BUCKET keys
    const bucketMapping: Record<string, keyof typeof BUCKETS> = {
      'product_images': 'PRODUCT_IMAGES',
      'category_icons': 'CATEGORY_ICONS',
      'tenant_logos': 'TENANT_LOGOS',
      'user_avatars': 'USER_AVATARS',
    }
    
    const bucketType = bucketMapping[bucketTypeParam]
    
    if (!bucketType || !BUCKETS[bucketType]) {
      return c.json({ error: 'Invalid bucket type' }, 404)
    }
    
    await deleteFile(bucketType, fileId)
    
    return c.json({
      success: true,
      message: 'File deleted successfully',
    })
  } catch (error) {
    console.error('Delete file error:', error)
    return c.json({ error: 'Failed to delete file' }, 500)
  }
})

export default files