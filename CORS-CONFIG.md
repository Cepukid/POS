# 🌐 **CORS Configuration Guide**

## 📋 **Overview**

POS SIP menggunakan environment-based CORS configuration untuk flexibility dalam development dan production deployment.

---

## ⚙️ **Environment Setup**

### **Development (.env)**
```bash
# Allow localhost origins for development
CORS_ORIGINS="http://localhost:3000,http://localhost:3001"
```

### **Staging (.env.staging)**
```bash
# Allow staging domains
CORS_ORIGINS="https://staging-app.possip.com,https://staging-admin.possip.com"
```

### **Production (.env.production)**
```bash
# Production domains only
CORS_ORIGINS="https://app.possip.com,https://admin.possip.com,https://www.possip.com"
```

---

## 🔧 **Configuration Examples**

### **Single Domain**
```bash
CORS_ORIGINS="https://app.possip.com"
```

### **Multiple Domains**
```bash
CORS_ORIGINS="https://app.possip.com,https://admin.possip.com,https://api.possip.com"
```

### **Wildcard Subdomain (Not Recommended for Production)**
```bash
# For development/testing only
CORS_ORIGINS="*.possip.com"
```

### **Mixed Protocols (Development)**
```bash
CORS_ORIGINS="http://localhost:3000,https://dev.possip.com,http://192.168.1.100:3000"
```

---

## 🏗️ **Deployment Scenarios**

### **Scenario 1: Single Domain Deployment**
```bash
# Business and admin on same domain, different paths
CORS_ORIGINS="https://possip.com"

# URLs:
# https://possip.com/         -> Business login
# https://possip.com/admin/   -> Admin portal
```

### **Scenario 2: Subdomain Separation**
```bash
# Separate subdomains for business and admin
CORS_ORIGINS="https://app.possip.com,https://admin.possip.com"

# URLs:
# https://app.possip.com      -> Business dashboard
# https://admin.possip.com    -> Admin portal  
```

### **Scenario 3: Multi-Environment**
```bash
# Development
CORS_ORIGINS="http://localhost:3000,http://localhost:3001"

# Staging
CORS_ORIGINS="https://staging-app.possip.com,https://staging-admin.possip.com"

# Production
CORS_ORIGINS="https://app.possip.com,https://admin.possip.com"
```

---

## 🔒 **Security Best Practices**

### **✅ DO:**
- ✅ **Specific Origins**: Always specify exact domains
- ✅ **HTTPS in Production**: Use secure protocols
- ✅ **Environment Variables**: Keep origins configurable
- ✅ **Minimal Permissions**: Only allow necessary origins

### **❌ DON'T:**
- ❌ **Wildcard (*) in Production**: Never use `origin: '*'` in production
- ❌ **HTTP in Production**: Avoid insecure protocols
- ❌ **Unused Origins**: Don't include unnecessary domains
- ❌ **Hardcoded Values**: Don't hardcode origins in code

---

## 📱 **Mobile App Support**

### **React Native / Ionic**
```bash
# Include mobile app origins
CORS_ORIGINS="https://app.possip.com,https://admin.possip.com,capacitor://localhost"
```

### **Electron App**
```bash
# Include electron app protocol
CORS_ORIGINS="https://app.possip.com,file://,app://"
```

---

## 🐳 **Docker Configuration**

### **Docker Compose**
```yaml
# docker-compose.yml
services:
  api:
    build: ./apps/api
    environment:
      - CORS_ORIGINS=${CORS_ORIGINS}
    env_file:
      - .env
```

### **Kubernetes ConfigMap**
```yaml
# k8s-config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: pos-sip-config
data:
  CORS_ORIGINS: "https://app.possip.com,https://admin.possip.com"
```

---

## ☁️ **Cloud Platform Examples**

### **Vercel**
```bash
# vercel.json environment
{
  "env": {
    "CORS_ORIGINS": "https://app-possip.vercel.app,https://admin-possip.vercel.app"
  }
}
```

### **Netlify**
```bash
# netlify.toml
[build.environment]
  CORS_ORIGINS = "https://app--possip.netlify.app,https://admin--possip.netlify.app"
```

### **Railway**
```bash
# Railway environment variables
CORS_ORIGINS=https://possip-app.up.railway.app,https://possip-admin.up.railway.app
```

---

## 🧪 **Testing CORS**

### **Test Script**
```bash
#!/bin/bash
# test-cors.sh

API_URL="http://localhost:3001"
ORIGIN="http://localhost:3000"

echo "Testing CORS for origin: $ORIGIN"

curl -H "Origin: $ORIGIN" \
     -H "Access-Control-Request-Method: POST" \
     -H "Access-Control-Request-Headers: X-Requested-With" \
     -X OPTIONS \
     $API_URL/api/health

echo "CORS test completed"
```

### **Browser Test**
```javascript
// Browser console test
fetch('http://localhost:3001/api/health', {
  method: 'GET',
  credentials: 'include',
})
.then(response => console.log('CORS working:', response.ok))
.catch(error => console.error('CORS error:', error))
```

---

## 🚨 **Troubleshooting**

### **Common CORS Errors**

#### **"Access to fetch blocked by CORS policy"**
```bash
# Check if origin is in CORS_ORIGINS
echo $CORS_ORIGINS

# Restart API server after changing .env
bun run dev
```

#### **"Credentials include but origin not allowed"**
```bash
# Make sure origin exactly matches (including protocol)
# Wrong: http://localhost:3000/ (trailing slash)
# Right: http://localhost:3000
CORS_ORIGINS="http://localhost:3000"
```

#### **"Preflight request failed"**
```bash
# Hono CORS automatically handles OPTIONS preflight requests
# No need to explicitly configure methods
```

### **Debug CORS Issues**
```typescript
// Add to index.ts for debugging
app.use('*', async (c, next) => {
  console.log('Request Origin:', c.req.header('Origin'))
  console.log('Allowed Origins:', process.env.CORS_ORIGINS)
  await next()
})
```

---

## 📋 **Configuration Checklist**

### **Development Setup**
- [ ] Set `CORS_ORIGINS="http://localhost:3000,http://localhost:3001"`
- [ ] Copy `.env.example` to `.env`
- [ ] Restart API server after changes
- [ ] Test frontend can connect to API

### **Production Setup**  
- [ ] Set production domains in `CORS_ORIGINS`
- [ ] Use HTTPS for all origins
- [ ] Remove localhost origins
- [ ] Test all frontend routes
- [ ] Monitor CORS errors in logs

### **Security Review**
- [ ] No wildcard (*) origins in production
- [ ] All origins use HTTPS
- [ ] Remove unused/test origins  
- [ ] Validate all domains are owned
- [ ] Test cross-origin requests work

---

## 🔄 **Hot Reload**

CORS configuration updates **require server restart**:

```bash
# After changing .env
cd apps/api
bun run dev  # Restart to apply new CORS settings
```

---

**✅ CORS configuration sekarang flexible dan production-ready!**