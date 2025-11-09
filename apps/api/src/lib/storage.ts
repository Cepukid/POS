import { Client as MinIOClient } from 'minio'
import { v4 as uuidv4 } from 'uuid'

// MinIO Configuration
const minioClient = new MinIOClient({
  endPoint: process.env.MINIO_ENDPOINT || 'localhost',
  port: parseInt(process.env.MINIO_PORT || '9000'),
  useSSL: process.env.MINIO_USE_SSL === 'true',
  accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
  secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
})

// Bucket names
const BUCKETS = {
  PRODUCT_IMAGES: 'product-images',
  CATEGORY_ICONS: 'category-icons',
  TENANT_LOGOS: 'tenant-logos',
  USER_AVATARS: 'user-avatars',
}

// Initialize buckets
export async function initializeBuckets() {
  try {
    for (const bucketName of Object.values(BUCKETS)) {
      const exists = await minioClient.bucketExists(bucketName)
      if (!exists) {
        await minioClient.makeBucket(bucketName, 'us-east-1')
        
        // Set bucket policy for public read access
        const policy = {
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Principal: { AWS: ['*'] },
              Action: ['s3:GetObject'],
              Resource: [`arn:aws:s3:::${bucketName}/*`],
            },
          ],
        }
        await minioClient.setBucketPolicy(bucketName, JSON.stringify(policy))
      }
    }
  } catch (error) {
    console.error('Failed to initialize buckets:', error)
  }
}

// File upload function with masked URLs
export async function uploadFile(
  file: Buffer | string,
  bucketType: keyof typeof BUCKETS,
  originalFileName: string,
  metadata: Record<string, string> = {}
): Promise<{ fileId: string; maskedUrl: string }> {
  try {
    const bucketName = BUCKETS[bucketType]
    const fileExtension = originalFileName.split('.').pop()
    const fileId = uuidv4()
    const objectName = `${fileId}.${fileExtension}`
    
    // Upload file to MinIO
    await minioClient.putObject(bucketName, objectName, file, {
      'Content-Type': getContentType(fileExtension || ''),
      'Original-Name': originalFileName,
      ...metadata,
    })
    
    // Return masked URL that goes through our API
    const baseUrl = process.env.API_URL || 'http://localhost:3001'
    
    // Convert bucket type back to frontend format for masked URL
    const bucketMapping: Record<keyof typeof BUCKETS, string> = {
      'PRODUCT_IMAGES': 'product_images',
      'CATEGORY_ICONS': 'category_icons', 
      'TENANT_LOGOS': 'tenant_logos',
      'USER_AVATARS': 'user_avatars',
    }
    
    const frontendBucketType = bucketMapping[bucketType]
    const maskedUrl = `${baseUrl}/api/files/${frontendBucketType}/${fileId}`
    
    return {
      fileId,
      maskedUrl,
    }
  } catch (error) {
    console.error('Upload failed:', error)
    throw new Error('Failed to upload file')
  }
}

// Get file from MinIO through masked URL
export async function getFile(
  bucketType: keyof typeof BUCKETS,
  fileId: string
): Promise<{ stream: any; metadata: any }> {
  try {
    const bucketName = BUCKETS[bucketType]
    
    // Find object by fileId (need to list objects to find the full name with extension)
    const objectsList = await minioClient.listObjects(bucketName, fileId, false)
    
    let objectName: string | null = null
    for await (const obj of objectsList) {
      if (obj.name?.startsWith(fileId)) {
        objectName = obj.name
        break
      }
    }
    
    if (!objectName) {
      throw new Error('File not found')
    }
    
    // Get object stream and metadata
    const stream = await minioClient.getObject(bucketName, objectName)
    const stat = await minioClient.statObject(bucketName, objectName)
    
    return {
      stream,
      metadata: {
        contentType: stat.metaData?.['content-type'] || 'application/octet-stream',
        size: stat.size,
        originalName: stat.metaData?.['original-name'] || objectName,
        lastModified: stat.lastModified,
      },
    }
  } catch (error) {
    console.error('Get file failed:', error)
    throw new Error('Failed to get file')
  }
}

// Delete file
export async function deleteFile(
  bucketType: keyof typeof BUCKETS,
  fileId: string
): Promise<void> {
  try {
    const bucketName = BUCKETS[bucketType]
    
    // Find object by fileId
    const objectsList = await minioClient.listObjects(bucketName, fileId, false)
    
    let objectName: string | null = null
    for await (const obj of objectsList) {
      if (obj.name?.startsWith(fileId)) {
        objectName = obj.name
        break
      }
    }
    
    if (objectName) {
      await minioClient.removeObject(bucketName, objectName)
    }
  } catch (error) {
    console.error('Delete file failed:', error)
    throw new Error('Failed to delete file')
  }
}

// Helper function to get content type
function getContentType(extension: string): string {
  const contentTypes: Record<string, string> = {
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'svg': 'image/svg+xml',
    'ico': 'image/x-icon',
    'pdf': 'application/pdf',
    'txt': 'text/plain',
    'csv': 'text/csv',
    'json': 'application/json',
  }
  
  return contentTypes[extension.toLowerCase()] || 'application/octet-stream'
}

// Export bucket names for use in other modules
export { BUCKETS }