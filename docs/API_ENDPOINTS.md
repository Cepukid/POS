# API Endpoints Documentation

## Base URL
- **Development**: `http://localhost:3001/api`
- **Production**: `https://api.possip.id/api`

## Authentication

### Web Authentication (Owners)
```
Authorization: Bearer <jwt_token>
```

### POS Authentication (Staff)
```
Authorization: PIN <tenant_id>:<encrypted_pin>
X-Device-ID: <device_identifier>
```

---

## Auth Endpoints

### POST /auth/register
Register new owner account with plan selection.

**Request:**
```json
{
  "email": "owner@example.com",
  "password": "password123",
  "name": "John Doe",
  "planId": "plan_starter_id",
  "tenantName": "My Store",
  "tenantSlug": "my-store"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_123",
      "email": "owner@example.com",
      "name": "John Doe",
      "plan": { "name": "Starter", "maxTenants": 1 }
    },
    "tenant": {
      "id": "tenant_123",
      "name": "My Store",
      "slug": "my-store"
    },
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

### POST /auth/login
Owner login with email/password.

**Request:**
```json
{
  "email": "owner@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "user_123",
      "email": "owner@example.com",
      "name": "John Doe",
      "tenants": [
        { "id": "tenant_123", "name": "My Store", "slug": "my-store" }
      ]
    },
    "token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

### POST /auth/pos-login
Staff login with PIN for POS access.

**Request:**
```json
{
  "tenantSlug": "my-store",
  "pin": "1234",
  "deviceId": "pos_tablet_001"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "staff": {
      "id": "staff_123",
      "name": "Jane Cashier",
      "role": "CASHIER"
    },
    "shift": {
      "id": "shift_123",
      "clockIn": "2024-01-15T09:00:00Z",
      "shiftDate": "2024-01-15"
    },
    "session": {
      "id": "session_123",
      "deviceId": "pos_tablet_001"
    },
    "token": "pos_eyJhbGciOiJIUzI1NiIs..."
  }
}
```

---

## Tenant Management

### GET /tenants
Get all tenants for authenticated user.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "tenant_123",
      "name": "My Store",
      "slug": "my-store",
      "isActive": true,
      "staffCount": 3,
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ],
  "limits": {
    "current": 1,
    "maximum": 3,
    "planName": "Business"
  }
}
```

### POST /tenants
Create new tenant (if within plan limits).

**Request:**
```json
{
  "name": "Second Store",
  "slug": "second-store",
  "email": "second@example.com",
  "phone": "+6281234567890",
  "address": "Jl. Example No. 123"
}
```

---

## Staff Management

### GET /tenants/:tenantId/staff
Get all staff for specific tenant.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "staff_123",
      "name": "Jane Cashier",
      "role": "CASHIER",
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00Z",
      "lastShift": {
        "clockIn": "2024-01-15T09:00:00Z",
        "clockOut": "2024-01-15T17:00:00Z"
      }
    }
  ],
  "limits": {
    "current": 3,
    "maximum": 10,
    "planName": "Business"
  }
}
```

### POST /tenants/:tenantId/staff
Add new staff member.

**Request:**
```json
{
  "name": "New Cashier",
  "pin": "5678",
  "role": "CASHIER"
}
```

### PUT /tenants/:tenantId/staff/:staffId/pin
Update staff PIN.

**Request:**
```json
{
  "newPin": "9999",
  "confirmPin": "9999"
}
```

---

## Shift & Attendance

### POST /pos/clock-out
End current shift for authenticated staff.

**Headers:** `Authorization: PIN <token>`

**Request:**
```json
{
  "notes": "Good shift today"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "shift": {
      "id": "shift_123",
      "clockIn": "2024-01-15T09:00:00Z",
      "clockOut": "2024-01-15T17:00:00Z",
      "totalHours": 8.0,
      "notes": "Good shift today"
    }
  }
}
```

### GET /tenants/:tenantId/shifts
Get shift reports for tenant.

**Query Parameters:**
- `startDate`: YYYY-MM-DD
- `endDate`: YYYY-MM-DD
- `staffId`: Filter by specific staff

---

## Product Management

### GET /tenants/:tenantId/products
Get all products for tenant.

**Query Parameters:**
- `category`: Filter by category
- `search`: Search by name/sku
- `active`: true/false

### POST /tenants/:tenantId/products
Create new product.

**Request:**
```json
{
  "name": "Coffee Latte",
  "sku": "COFFEE_LATTE",
  "price": 25000,
  "cost": 10000,
  "stock": 100,
  "minStock": 10,
  "categoryId": "category_123"
}
```

---

## Transaction (POS)

### POST /pos/orders
Create new order transaction.

**Headers:** `Authorization: PIN <token>`

**Request:**
```json
{
  "items": [
    {
      "productId": "product_123",
      "quantity": 2,
      "unitPrice": 25000
    }
  ],
  "paymentMethod": "CASH",
  "paymentAmount": 60000,
  "discount": 5000,
  "notes": "Extra hot"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "order": {
      "id": "order_123",
      "orderNumber": "ORD-20240115-001",
      "subtotal": 50000,
      "discount": 5000,
      "tax": 0,
      "total": 45000,
      "paymentAmount": 60000,
      "changeAmount": 15000,
      "status": "COMPLETED"
    }
  }
}
```

### GET /pos/orders/today
Get today's orders for current staff.

---

## Reports & Analytics

### GET /tenants/:tenantId/reports/sales
Sales reports by date range.

**Query Parameters:**
- `startDate`: YYYY-MM-DD
- `endDate`: YYYY-MM-DD
- `groupBy`: daily|weekly|monthly

### GET /tenants/:tenantId/reports/top-products
Best selling products report.

---

## Subscription Management

### GET /billing/subscription
Get current subscription details.

### POST /billing/upgrade
Upgrade subscription plan.

**Request:**
```json
{
  "planId": "plan_business_id",
  "billingCycle": "MONTHLY"
}
```

---

## Error Responses

### Standard Error Format
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": {
      "field": "email",
      "issue": "Email already exists"
    }
  }
}
```

### Common Error Codes
- `VALIDATION_ERROR`: Request data validation failed
- `UNAUTHORIZED`: Invalid or missing authentication
- `FORBIDDEN`: User doesn't have permission
- `NOT_FOUND`: Resource not found
- `PLAN_LIMIT_EXCEEDED`: Action exceeds subscription limits
- `SHIFT_REQUIRED`: Action requires active shift
- `PIN_INVALID`: Invalid PIN for POS access

---

## Rate Limiting

- **Web API**: 100 requests/minute per user
- **POS API**: 1000 requests/minute per device
- **Public API**: 20 requests/minute per IP

## Response Headers
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1642234567
```