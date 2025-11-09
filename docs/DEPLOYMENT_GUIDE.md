# Deployment Guide

## Overview
Panduan deployment untuk POS SIP system ke berbagai environment mulai dari development hingga production.

---

## Development Setup

### 1. Prerequisites
```bash
# Required software
- Node.js 18+
- Bun (latest)
- Docker & Docker Compose
- Git
```

### 2. Local Development
```bash
# Clone repository
git clone https://github.com/your-org/pos-sip.git
cd pos-sip

# Install dependencies
npm install

# Start database only
npm run dev:db

# Start development servers
npm run dev
```

**Services:**
- API: http://localhost:3001
- Web: http://localhost:3000
- PostgreSQL: localhost:5432
- Redis: localhost:6379

### 3. Environment Variables

Create `.env.local` files in each app:

**apps/api/.env.local:**
```env
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pos_sip
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-super-secret-jwt-key
BCRYPT_ROUNDS=10
```

**apps/web/.env.local:**
```env
NODE_ENV=development
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret
```

---

## Docker Production Setup

### 1. Production Docker Compose

**docker-compose.prod.yml:**
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped
    networks:
      - app-network

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    networks:
      - app-network

  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile.prod
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      REDIS_URL: redis://redis:6379
      JWT_SECRET: ${JWT_SECRET}
    depends_on:
      - postgres
      - redis
    restart: unless-stopped
    networks:
      - app-network

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile.prod
    environment:
      NODE_ENV: production
      NEXT_PUBLIC_API_URL: https://api.possip.id/api
    depends_on:
      - api
    restart: unless-stopped
    networks:
      - app-network

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - web
      - api
    restart: unless-stopped
    networks:
      - app-network

volumes:
  postgres_data:

networks:
  app-network:
    driver: bridge
```

### 2. Production Dockerfiles

**apps/api/Dockerfile.prod:**
```dockerfile
FROM oven/bun:1-alpine AS builder

WORKDIR /app
COPY package.json turbo.json ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN bun install
RUN cd packages/database && bun run generate
RUN cd apps/api && bun run build

FROM oven/bun:1-alpine AS runner
WORKDIR /app
COPY --from=builder /app/apps/api/dist ./
COPY --from=builder /app/packages/database/node_modules/.prisma ./node_modules/.prisma
EXPOSE 3001
USER bun
CMD ["bun", "run", "index.js"]
```

**apps/web/Dockerfile.prod:**
```dockerfile
FROM node:18-alpine AS builder

WORKDIR /app
COPY package.json turbo.json ./
COPY packages ./packages
COPY apps/web ./apps/web
RUN npm install
RUN npm run build

FROM node:18-alpine AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./.next/static
COPY --from=builder /app/apps/web/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

---

## Cloud Deployment Options

### 1. VPS Deployment (DigitalOcean, Vultr, etc.)

**Setup Steps:**
```bash
# 1. Provision VPS (Ubuntu 22.04)
# 2. Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# 3. Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# 4. Setup SSL with Let's Encrypt
sudo apt install certbot python3-certbot-nginx

# 5. Clone and deploy
git clone https://github.com/your-org/pos-sip.git
cd pos-sip
cp .env.example .env.prod
# Edit .env.prod with production values
docker-compose -f docker-compose.prod.yml up -d
```

### 2. Railway Deployment

**railway.json:**
```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "NIXPACKS"
  },
  "deploy": {
    "startCommand": "npm run start:api",
    "healthcheckPath": "/health"
  }
}
```

**Deploy Commands:**
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login and deploy
railway login
railway init
railway up
```

### 3. Vercel Deployment (Web Only)

**vercel.json:**
```json
{
  "version": 2,
  "builds": [
    {
      "src": "apps/web/next.config.js",
      "use": "@vercel/next"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "apps/web/$1"
    }
  ]
}
```

---

## Database Setup

### 1. Production Database (PostgreSQL)

**Recommended Providers:**
- **Supabase**: Managed PostgreSQL with built-in auth
- **Neon**: Serverless PostgreSQL
- **Railway**: Simple PostgreSQL hosting
- **DigitalOcean Managed Database**

**Setup Schema:**
```bash
# Using Prisma
cd packages/database
npx prisma db push --preview-feature
npx prisma generate
npx prisma db seed
```

### 2. Database Migrations

**packages/database/package.json:**
```json
{
  "scripts": {
    "migrate:deploy": "prisma migrate deploy",
    "migrate:dev": "prisma migrate dev",
    "seed": "bun run seed.ts"
  }
}
```

**Migration Workflow:**
```bash
# Development
npm run db:migrate:dev

# Production
npm run db:migrate:deploy
```

---

## Environment Configuration

### 1. Production Environment Variables

**.env.prod:**
```env
# Database
DATABASE_URL=postgresql://user:password@host:5432/pos_sip
REDIS_URL=redis://host:6379

# Security
JWT_SECRET=super-secure-random-string-64-chars
BCRYPT_ROUNDS=12

# Payment
MIDTRANS_SERVER_KEY=your-midtrans-server-key
MIDTRANS_CLIENT_KEY=your-midtrans-client-key
MIDTRANS_IS_PRODUCTION=true

# Email
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# Storage
AWS_ACCESS_KEY_ID=your-aws-key
AWS_SECRET_ACCESS_KEY=your-aws-secret
AWS_S3_BUCKET=pos-sip-uploads
AWS_REGION=ap-southeast-1

# Analytics
GOOGLE_ANALYTICS_ID=GA_MEASUREMENT_ID
```

### 2. Secrets Management

**Using Docker Secrets:**
```bash
# Create secrets
echo "your-jwt-secret" | docker secret create jwt_secret -
echo "your-db-password" | docker secret create db_password -

# Use in compose
services:
  api:
    secrets:
      - jwt_secret
      - db_password
```

---

## SSL & Security

### 1. Nginx Configuration

**nginx.conf:**
```nginx
events {
    worker_connections 1024;
}

http {
    upstream api {
        server api:3001;
    }

    upstream web {
        server web:3000;
    }

    server {
        listen 80;
        server_name possip.id www.possip.id;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name possip.id www.possip.id;

        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;

        location /api/ {
            proxy_pass http://api/api/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }

        location / {
            proxy_pass http://web/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
        }
    }
}
```

### 2. Security Headers

```nginx
# Add to server block
add_header X-Content-Type-Options nosniff;
add_header X-Frame-Options DENY;
add_header X-XSS-Protection "1; mode=block";
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";
```

---

## Monitoring & Logging

### 1. Health Checks

**API Health Endpoint:**
```typescript
app.get('/health', async (c) => {
  const dbStatus = await checkDatabaseConnection()
  const redisStatus = await checkRedisConnection()
  
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: dbStatus,
    redis: redisStatus,
    version: process.env.npm_package_version
  })
})
```

### 2. Logging Setup

**Production Logging:**
```bash
# Centralized logging with Docker
docker run -d --name filebeat \
  --user=root \
  --volume="/var/lib/docker/containers:/var/lib/docker/containers:ro" \
  --volume="/var/run/docker.sock:/var/run/docker.sock:ro" \
  docker.elastic.co/beats/filebeat:7.15.0
```

### 3. Monitoring with Uptime Robot

```bash
# Monitor these endpoints
https://possip.id/health          # Web health
https://api.possip.id/api/health  # API health
```

---

## Backup Strategy

### 1. Database Backup

**Automated Backup Script:**
```bash
#!/bin/bash
# backup-db.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups/postgres"
DB_NAME="pos_sip"

mkdir -p $BACKUP_DIR

docker exec postgres pg_dump -U postgres $DB_NAME > $BACKUP_DIR/backup_$DATE.sql

# Keep only last 7 days
find $BACKUP_DIR -name "backup_*.sql" -mtime +7 -delete
```

**Crontab Setup:**
```bash
# Run daily at 2 AM
0 2 * * * /path/to/backup-db.sh
```

### 2. File Backup

```bash
# Backup uploaded files
rsync -av /path/to/uploads/ s3://pos-sip-backups/uploads/
```

---

## Scaling Considerations

### 1. Database Scaling
- **Read Replicas**: For reporting queries
- **Connection Pooling**: PgBouncer setup
- **Partitioning**: Large transaction tables

### 2. Application Scaling
- **Load Balancer**: Multiple API instances
- **CDN**: Static assets via CloudFlare
- **Caching**: Redis for session & data caching

### 3. Cost Optimization
- **Image Optimization**: Multi-stage Docker builds
- **Resource Limits**: Set CPU/memory limits
- **Auto-scaling**: Based on CPU/memory metrics

---

## Troubleshooting

### Common Issues:

1. **Database Connection Issues**
   ```bash
   # Check connection
   docker exec -it postgres psql -U postgres -d pos_sip
   ```

2. **Memory Issues**
   ```bash
   # Monitor container memory
   docker stats
   ```

3. **SSL Certificate Issues**
   ```bash
   # Renew Let's Encrypt
   certbot renew --quiet
   ```

4. **API Performance**
   ```bash
   # Check API logs
   docker logs pos-api --tail 100
   ```