# Database Schema Documentation

## Overview
Database schema untuk POS SIP menggunakan PostgreSQL dengan pendekatan multi-tenant yang aman dan scalable.

## Core Tables

### 1. Plans (Subscription Plans)
```sql
CREATE TABLE plans (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  name VARCHAR(50) NOT NULL UNIQUE,
  description TEXT,
  price DECIMAL(12,2) NOT NULL,
  yearly_price DECIMAL(12,2),
  currency VARCHAR(3) DEFAULT 'IDR',
  billing_cycle ENUM('MONTHLY', 'YEARLY') DEFAULT 'MONTHLY',
  max_tenants INTEGER,
  max_staff_per_tenant INTEGER,
  features JSONB DEFAULT '[]',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Sample Data:**
```sql
INSERT INTO plans (name, price, yearly_price, max_tenants, max_staff_per_tenant, features) VALUES
('Starter', 150000.00, 1500000.00, 1, 3, '["pos", "basic_reports"]'),
('Business', 400000.00, 4000000.00, 3, 10, '["pos", "advanced_reports", "inventory"]'),
('Enterprise', 1000000.00, 10000000.00, 10, null, '["pos", "advanced_reports", "inventory", "api", "integrations"]');
```

### 2. Users (Global Account Owners)
```sql
CREATE TABLE users (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  plan_id VARCHAR(25) REFERENCES plans(id),
  subscription_status ENUM('TRIAL', 'ACTIVE', 'EXPIRED', 'CANCELLED') DEFAULT 'TRIAL',
  trial_ends_at TIMESTAMP,
  subscription_ends_at TIMESTAMP,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### 3. Subscriptions (Payment History)
```sql
CREATE TABLE subscriptions (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  user_id VARCHAR(25) REFERENCES users(id) ON DELETE CASCADE,
  plan_id VARCHAR(25) REFERENCES plans(id),
  status ENUM('PENDING', 'ACTIVE', 'CANCELLED', 'EXPIRED') DEFAULT 'PENDING',
  start_date TIMESTAMP NOT NULL,
  end_date TIMESTAMP NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'IDR',
  payment_method VARCHAR(50),
  external_subscription_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### 4. Tenants (Merchant Stores)
```sql
CREATE TABLE tenants (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(255),
  phone VARCHAR(20),
  address TEXT,
  logo VARCHAR(500),
  owner_id VARCHAR(25) REFERENCES users(id) ON DELETE CASCADE,
  settings JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT unique_slug_per_owner UNIQUE(slug, owner_id)
);
```

### 5. Staff (POS Users)
```sql
CREATE TABLE staff (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  name VARCHAR(255) NOT NULL,
  pin VARCHAR(255) NOT NULL, -- Encrypted PIN
  role ENUM('CASHIER', 'MANAGER') DEFAULT 'CASHIER',
  tenant_id VARCHAR(25) REFERENCES tenants(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT unique_pin_per_tenant UNIQUE(pin, tenant_id)
);
```

### 6. Shifts (Attendance & Work Sessions)
```sql
CREATE TABLE shifts (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  staff_id VARCHAR(25) REFERENCES staff(id) ON DELETE CASCADE,
  tenant_id VARCHAR(25) REFERENCES tenants(id) ON DELETE CASCADE,
  clock_in TIMESTAMP NOT NULL,
  clock_out TIMESTAMP,
  shift_date DATE NOT NULL,
  total_hours DECIMAL(4,2),
  notes TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### 7. POS Sessions
```sql
CREATE TABLE pos_sessions (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  staff_id VARCHAR(25) REFERENCES staff(id) ON DELETE CASCADE,
  shift_id VARCHAR(25) REFERENCES shifts(id) ON DELETE CASCADE,
  device_id VARCHAR(255),
  login_at TIMESTAMP NOT NULL DEFAULT NOW(),
  logout_at TIMESTAMP,
  is_active BOOLEAN DEFAULT true,
  last_activity TIMESTAMP DEFAULT NOW()
);
```

## Business Logic Tables

### 8. Categories
```sql
CREATE TABLE categories (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  name VARCHAR(255) NOT NULL,
  tenant_id VARCHAR(25) REFERENCES tenants(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT unique_category_per_tenant UNIQUE(name, tenant_id)
);
```

### 9. Products
```sql
CREATE TABLE products (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  sku VARCHAR(100),
  price DECIMAL(12,2) NOT NULL DEFAULT 0,
  cost DECIMAL(12,2) DEFAULT 0,
  stock INTEGER DEFAULT 0,
  min_stock INTEGER DEFAULT 0,
  category_id VARCHAR(25) REFERENCES categories(id) ON DELETE SET NULL,
  tenant_id VARCHAR(25) REFERENCES tenants(id) ON DELETE CASCADE,
  image VARCHAR(500),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  
  CONSTRAINT unique_sku_per_tenant UNIQUE(sku, tenant_id)
);
```

### 10. Orders (Transactions)
```sql
CREATE TABLE orders (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  order_number VARCHAR(50) NOT NULL UNIQUE,
  status ENUM('PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED') DEFAULT 'PENDING',
  subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount DECIMAL(12,2) DEFAULT 0,
  tax DECIMAL(12,2) DEFAULT 0,
  total DECIMAL(12,2) NOT NULL DEFAULT 0,
  payment_method VARCHAR(50),
  payment_amount DECIMAL(12,2) DEFAULT 0,
  change_amount DECIMAL(12,2) DEFAULT 0,
  notes TEXT,
  tenant_id VARCHAR(25) REFERENCES tenants(id) ON DELETE CASCADE,
  staff_id VARCHAR(25) REFERENCES staff(id),
  shift_id VARCHAR(25) REFERENCES shifts(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### 11. Order Items
```sql
CREATE TABLE order_items (
  id VARCHAR(25) PRIMARY KEY DEFAULT generate_cuid(),
  order_id VARCHAR(25) REFERENCES orders(id) ON DELETE CASCADE,
  product_id VARCHAR(25) REFERENCES products(id),
  product_name VARCHAR(255) NOT NULL, -- Snapshot
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price DECIMAL(12,2) NOT NULL,
  total_price DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

## Indexes for Performance

```sql
-- User lookup
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_plan ON users(plan_id);

-- Tenant queries
CREATE INDEX idx_tenants_owner ON tenants(owner_id);
CREATE INDEX idx_tenants_slug ON tenants(slug);

-- Staff queries
CREATE INDEX idx_staff_tenant ON staff(tenant_id);
CREATE INDEX idx_staff_pin ON staff(pin, tenant_id);

-- Shift & attendance
CREATE INDEX idx_shifts_staff_date ON shifts(staff_id, shift_date);
CREATE INDEX idx_shifts_tenant_date ON shifts(tenant_id, shift_date);

-- Product queries
CREATE INDEX idx_products_tenant ON products(tenant_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_sku ON products(sku, tenant_id);

-- Order queries
CREATE INDEX idx_orders_tenant_date ON orders(tenant_id, created_at);
CREATE INDEX idx_orders_staff ON orders(staff_id);
CREATE INDEX idx_orders_shift ON orders(shift_id);
```

## Data Validation Rules

1. **Tenant Limits**: User tidak bisa membuat tenant melebihi plan.max_tenants
2. **Staff Limits**: Tenant tidak bisa menambah staff melebihi plan.max_staff_per_tenant
3. **PIN Uniqueness**: PIN harus unik per tenant (bukan global)
4. **Active Shift**: Staff hanya bisa punya 1 shift aktif per waktu
5. **Subscription Status**: Akses dibatasi berdasarkan subscription_status

## Security Considerations

1. **Row Level Security (RLS)**: Implement untuk tenant isolation
2. **Encrypted Fields**: PIN dan password menggunakan bcrypt
3. **Audit Trail**: Semua tabel punya created_at/updated_at
4. **Soft Deletes**: Gunakan is_active flag untuk data penting
5. **Foreign Key Constraints**: CASCADE DELETE untuk data consistency