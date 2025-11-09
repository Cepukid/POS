# POS SIP - System Design Documentation

## Overview

POS SIP adalah platform manajemen bisnis multi-tenant dengan subscription model yang dirancang untuk pasar Indonesia. Sistem terdiri dari 2 platform terpisah:

- **Web Dashboard**: Platform manajemen untuk owner/admin
- **Mobile POS App**: Aplikasi kasir untuk staff (future development)

Sistem menggunakan konsep global identity dengan pembatasan akses berdasarkan role dan subscription plan.

## Key Features

### 1. Global Identity System
- **1 Email = 1 Global Account** yang bisa mengakses multiple tenants
- Owner dapat memiliki beberapa toko dengan satu akses email
- **Web-focused Platform** - Staff management melalui web dashboard

### 2. Subscription-based Multi-tenancy
- Berbagai paket langganan dengan pembatasan tenant dan staff
- Pricing dalam Rupiah untuk pasar Indonesia
- Integrasi payment gateway lokal (Midtrans/Xendit)

### 3. Role-based Access Control
- **Owner**: Akses web dashboard untuk management (NO POS)
- **Staff**: Akses mobile POS app untuk transaksi (NO web)
- **Super Admin**: Manage semua sistem via web (internal)

## Architecture

### Tech Stack
- **Backend API**: Hono + Bun + TypeScript (shared)
- **Web Dashboard**: Next.js 14 + TypeScript (management)
- **Mobile POS**: React Native + Expo (future)
- **Database**: PostgreSQL
- **Cache**: Redis
- **Container**: Docker + Docker Compose
- **Monorepo**: Turborepo

### System Components
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Web Dashboard │    │    POS Client   │    │   Admin Panel   │
│   (Next.js)     │    │   (Mobile App)  │    │   (Next.js)     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────────┐
                    │   API Server    │
                    │    (Hono)       │
                    └─────────────────┘
                                 │
                    ┌─────────────────┐    ┌─────────────────┐
                    │  PostgreSQL     │    │     Redis       │
                    │   (Primary)     │    │    (Cache)      │
                    └─────────────────┘    └─────────────────┘
```

## Subscription Plans

| Plan | Harga/Bulan | Max Tenants | Max Staff/Tenant | Features |
|------|-------------|-------------|------------------|----------|
| **Starter** | Rp 150.000 | 1 | 3 | Basic POS, Laporan Sederhana |
| **Business** | Rp 400.000 | 3 | 10 | + Advanced Reports, Inventory |
| **Enterprise** | Rp 1.000.000 | 10 | Unlimited | + API Access, Integrations |

## User Roles & Access

### 1. Super Admin
- **Access**: Admin panel (`/admin/*`)
- **Capabilities**:
  - Manage all tenants
  - Manage subscription plans
  - System analytics
  - Payment management

### 2. Owner (Tenant Owner)
- **Access**: Web dashboard (`/dashboard/*`)
- **Authentication**: Email + Password
- **Capabilities**:
  - Create/manage tenants (up to plan limit)
  - Manage staff (up to plan limit)
  - View reports and analytics
  - Billing and subscription management

### 3. Staff
- **Access**: POS client only
- **Authentication**: PIN (4-6 digits)
- **Capabilities**:
  - Clock-in/clock-out
  - Process transactions
  - Basic inventory operations
  - View daily sales summary

## Security Model

### Authentication
- **Web**: JWT tokens with email/password
- **POS**: PIN-based with device binding
- **Session**: Redis-based session storage

### Authorization
- Role-based permissions
- Tenant-level data isolation
- Plan-based feature restrictions
- API rate limiting per plan

### Data Protection
- Password hashing (bcrypt)
- PIN encryption
- HTTPS enforcement
- SQL injection prevention (Prisma)

## Compliance & Standards
- GDPR-compliant data handling
- PCI DSS considerations for payment
- Indonesian tax regulation support
- Multi-language support (ID/EN)