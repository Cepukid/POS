# POS SIP Documentation

Selamat datang di dokumentasi lengkap untuk sistem POS SIP - Platform Point of Sale multi-tenant dengan subscription model untuk pasar Indonesia.

## 📚 Daftar Dokumentasi

### 1. [System Design](./SYSTEM_DESIGN.md)
- Overview arsitektur sistem
- Tech stack yang digunakan  
- Subscription plans & pricing
- Security model
- Compliance & standards

### 2. [Database Schema](./DATABASE_SCHEMA.md)
- ERD lengkap database
- Tabel dan relasi
- Index untuk performance
- Data validation rules
- Security considerations

### 3. [API Endpoints](./API_ENDPOINTS.md)
- Authentication endpoints
- Tenant & staff management
- POS transaction APIs
- Reports & analytics
- Error handling & rate limiting

### 4. [User Flows](./USER_FLOWS.md)
- Owner registration & onboarding
- Web dashboard usage
- Staff POS operations
- Subscription & billing flows
- Mobile app usage (future)

### 5. [Deployment Guide](./DEPLOYMENT_GUIDE.md)
- Development setup
- Docker production deployment
- Cloud deployment options
- Database setup & migrations
- SSL, monitoring & backup

## 🚀 Quick Start

```bash
# Clone repository
git clone https://github.com/your-org/pos-sip.git
cd pos-sip

# Install dependencies
npm install

# Start databases
npm run dev:db

# Start development
npm run dev
```

**Services:**
- Web Dashboard: http://localhost:3000
- API Server: http://localhost:3001
- Database: PostgreSQL (port 5432)
- Cache: Redis (port 6379)

## 🏗️ Platform Architecture

### Web Dashboard (Owner/Admin)
**Platform**: Next.js Web Application  
**Users**: Owner & Super Admin  
**Functions**:
- Tenant & subscription management
- Staff management & PIN generation
- Product & inventory management
- Reports, analytics & insights
- Settings & configurations
- **NO POS transactions** - management only

### Mobile POS App (Staff)
**Platform**: React Native Mobile App (Future)  
**Users**: Staff only  
**Functions**:
- PIN-based authentication
- Transaction processing
- Payment handling
- Shift management
- Basic inventory updates
- **NO management features** - POS only

## 🏗️ System Overview

### Key Features
- **Multi-tenant Management System** dengan subscription model
- **Global Identity** - 1 email untuk multiple toko
- **Web Dashboard** - kelola toko, staff, produk, dan laporan
- **Subscription Plans** dengan limits tenant & staff
- **Pricing dalam Rupiah** untuk pasar Indonesia
- **Mobile POS App** - aplikasi kasir terpisah dengan PIN access

### Tech Stack
- **Backend**: Hono + Bun + TypeScript
- **Frontend**: Next.js 14 + TypeScript
- **Database**: PostgreSQL + Redis
- **Container**: Docker + Docker Compose
- **Monorepo**: Turborepo

## 📋 Subscription Plans

| Plan | Harga/Bulan | Max Tenants | Max Staff/Tenant |
|------|-------------|-------------|------------------|
| **Starter** | Rp 150.000 | 1 | 3 |
| **Business** | Rp 400.000 | 3 | 10 |
| **Enterprise** | Rp 1.000.000 | 10 | Unlimited |

## 👥 User Roles

### Owner (Tenant Owner) - Web Dashboard
- Login via web dengan email/password
- Manage multiple tenants (sesuai plan limit)
- Manage staff & generate PIN
- Manage products, categories, dan inventory
- Access reports & analytics
- Billing & subscription management
- **TIDAK ada akses POS** - hanya dashboard management

### Staff (POS Users) - Mobile App Only
- Login POS via mobile app dengan PIN (6 digit)
- Auto clock-in/clock-out dengan shift
- Process transactions & payments
- Basic inventory operations
- **TIDAK bisa akses web dashboard** - hanya mobile POS

### Super Admin (Internal) - Web Dashboard
- Manage semua tenants & users
- Subscription plan management
- System analytics & monitoring
- Payment processing oversight

## 🔐 Security Features

- **JWT Authentication** untuk web access
- **Encrypted PIN** untuk POS access
- **Tenant-level Data Isolation**
- **Role-based Permissions**
- **Plan-based Feature Restrictions**
- **Rate Limiting** per subscription plan

## 🌐 Deployment Options

### Development
```bash
npm run dev:db    # Database via Docker
npm run dev       # Local development
```

### Production
- **VPS**: Docker Compose setup
- **Railway**: Managed hosting
- **Vercel**: Frontend deployment
- **Supabase**: Managed database

## 📊 Monitoring & Analytics

### Health Checks
- `/health` - Web application
- `/api/health` - API server
- Database connectivity
- Redis connectivity

### Key Metrics
- Daily Active Users (DAU)
- Transactions per day
- Plan upgrade rates
- Revenue metrics
- System performance

## 🔧 Development Workflow

1. **Feature Development**
   - Create feature branch
   - Implement backend API
   - Implement frontend UI
   - Write tests
   - Update documentation

2. **Testing**
   - Unit tests (API endpoints)
   - Integration tests (Database)
   - E2E tests (User flows)
   - Load testing (Performance)

3. **Deployment**
   - Staging environment testing
   - Database migrations
   - Production deployment
   - Monitoring & alerts

## 📝 Contributing

### Code Style
- TypeScript strict mode
- ESLint + Prettier
- Commit messages: `feat:`, `fix:`, `docs:`
- Pull request reviews required

### Documentation
- Update relevant docs untuk setiap perubahan
- API changes harus update API_ENDPOINTS.md
- Database changes harus update DATABASE_SCHEMA.md
- New features harus update USER_FLOWS.md

## 🚨 Support & Issues

### Development Issues
- Check dokumentasi terlebih dahulu
- Search existing GitHub issues
- Create detailed issue dengan reproduction steps

### Production Issues  
- Check health endpoints
- Review application logs
- Check database performance
- Monitor subscription status

---

## 📞 Kontak

- **Development Team**: dev@possip.id
- **Support**: support@possip.id
- **Business**: business@possip.id

---

*Dokumentasi ini akan terus diupdate seiring perkembangan sistem POS SIP.*