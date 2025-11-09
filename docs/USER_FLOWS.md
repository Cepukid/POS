# User Flows Documentation

## Overview
Dokumentasi ini menjelaskan alur penggunaan sistem POS SIP dari perspektif berbagai user roles.

---

## 1. Owner Registration & Onboarding

### 1.1 New Owner Registration
```mermaid
graph TD
    A[Landing Page] --> B[Pricing Page]
    B --> C[Choose Plan]
    C --> D[Registration Form]
    D --> E[Payment Setup]
    E --> F[Create First Tenant]
    F --> G[Dashboard Welcome]
    G --> H[Add First Staff]
    H --> I[POS Ready]
```

**Steps:**
1. **Landing Page** (`/`) 
   - Overview fitur POS SIP
   - Call-to-action "Mulai Gratis"

2. **Pricing Page** (`/pricing`)
   - Bandingkan paket Starter vs Business vs Enterprise
   - Pilih paket dan cycle (monthly/yearly)

3. **Registration** (`/register`)
   - Email, password, nama lengkap
   - Nama toko pertama & slug
   - Konfirmasi paket yang dipilih

4. **Payment Setup** (`/register/payment`)
   - Input metode pembayaran (Midtrans)
   - Trial 14 hari untuk semua paket

5. **Tenant Setup** (`/register/setup`)
   - Detail toko: alamat, phone, logo
   - Pengaturan dasar: timezone, currency

6. **Dashboard Welcome** (`/dashboard`)
   - Tour interface dashboard
   - Quick actions untuk setup

### 1.2 Add Additional Tenant (Multi-store)
```mermaid
graph TD
    A[Dashboard] --> B[Check Plan Limits]
    B --> C{Under Limit?}
    C -->|Yes| D[Create New Tenant]
    C -->|No| E[Upgrade Plan Modal]
    D --> F[Tenant Setup Form]
    F --> G[New Tenant Active]
    E --> H[Payment Process]
    H --> I[Plan Upgraded]
    I --> D
```

---

## 2. Owner Web Dashboard Usage

### 2.1 Daily Operations Flow
```mermaid
graph TD
    A[Login] --> B{Multiple Tenants?}
    B -->|Yes| C[Select Tenant]
    B -->|No| D[Main Dashboard]
    C --> D
    D --> E[View Today's Sales]
    E --> F[Check Staff Shifts]
    F --> G[Review Transactions]
    G --> H[Manage Inventory]
    H --> I[Generate Reports]
```

**Key Pages:**
- `/dashboard` - Tenant selection (if multiple)
- `/dashboard/[tenant]` - Main dashboard
- `/dashboard/[tenant]/sales` - Sales overview
- `/dashboard/[tenant]/staff` - Staff management
- `/dashboard/[tenant]/products` - Inventory
- `/dashboard/[tenant]/reports` - Analytics

### 2.2 Staff Management Flow
```mermaid
graph TD
    A[Staff Page] --> B[Check Limits]
    B --> C{Under Limit?}
    C -->|Yes| D[Add Staff Form]
    C -->|No| E[Upgrade Plan]
    D --> F[Generate PIN]
    F --> G[Staff Created]
    G --> H[Share PIN with Staff]
    H --> I[Test POS Login]
```

---

## 3. Staff POS Operations

### 3.1 Daily Shift Flow
```mermaid
graph TD
    A[POS Device] --> B[PIN Input]
    B --> C{PIN Valid?}
    C -->|No| B
    C -->|Yes| D[Auto Clock-in]
    D --> E[POS Dashboard]
    E --> F[Process Transactions]
    F --> G[Handle Customers]
    G --> H[Shift End]
    H --> I[Clock-out]
    I --> J[Shift Summary]
```

**POS Pages:**
- `/pos/login` - PIN input
- `/pos/dashboard` - Main POS interface
- `/pos/checkout` - Transaction processing
- `/pos/products` - Product catalog
- `/pos/clock-out` - End shift

### 3.2 Transaction Processing Flow
```mermaid
graph TD
    A[POS Dashboard] --> B[New Order]
    B --> C[Scan/Search Product]
    C --> D[Add to Cart]
    D --> E{More Items?}
    E -->|Yes| C
    E -->|No| F[Review Order]
    F --> G[Apply Discount]
    G --> H[Choose Payment]
    H --> I[Process Payment]
    I --> J[Print Receipt]
    J --> K[Order Complete]
```

---

## 4. Subscription & Billing

### 4.1 Plan Upgrade Flow
```mermaid
graph TD
    A[Current Plan Limit] --> B[Upgrade Modal]
    B --> C[Compare Plans]
    C --> D[Select New Plan]
    D --> E[Billing Preview]
    E --> F[Payment Process]
    F --> G[Plan Activated]
    G --> H[New Limits Applied]
    H --> I[Continue Operation]
```

### 4.2 Payment & Renewal
```mermaid
graph TD
    A[Subscription Near Expiry] --> B[Email Reminder]
    B --> C[Auto-renewal]
    C --> D{Payment Success?}
    D -->|Yes| E[Renewed]
    D -->|No| F[Grace Period]
    F --> G[Manual Payment]
    G --> H{Paid?}
    H -->|Yes| E
    H -->|No| I[Service Suspended]
```

---

## 5. Mobile App Usage (Future)

### 5.1 Mobile POS Flow
```mermaid
graph TD
    A[Download App] --> B[Tenant Setup]
    B --> C[Staff PIN Login]
    C --> D[Sync Products]
    D --> E[Mobile POS Ready]
    E --> F[Offline Transactions]
    F --> G[Sync When Online]
```

### 5.2 Owner Mobile Dashboard
```mermaid
graph TD
    A[Mobile Login] --> B[Quick Stats]
    B --> C[Real-time Sales]
    C --> D[Staff Activity]
    D --> E[Push Notifications]
    E --> F[Quick Actions]
```

---

## 6. Error Handling & Edge Cases

### 6.1 Plan Limits Exceeded
```mermaid
graph TD
    A[Action Triggered] --> B[Check Limits]
    B --> C{Within Limits?}
    C -->|No| D[Block Action]
    D --> E[Show Upgrade Modal]
    E --> F[Redirect to Billing]
    C -->|Yes| G[Proceed Action]
```

### 6.2 Payment Failed
```mermaid
graph TD
    A[Payment Failure] --> B[Retry Payment]
    B --> C{Success?}
    C -->|No| D[Grace Period]
    D --> E[Email Notifications]
    E --> F[Manual Payment Link]
    F --> G{Paid in Time?}
    G -->|No| H[Suspend Service]
    G -->|Yes| I[Restore Service]
    C -->|Yes| I
```

### 6.3 Staff PIN Forgotten
```mermaid
graph TD
    A[PIN Forgotten] --> B[Contact Owner]
    B --> C[Owner Login Web]
    C --> D[Reset Staff PIN]
    D --> E[Generate New PIN]
    E --> F[Share with Staff]
    F --> G[Staff Login Again]
```

---

## 7. Security & Access Control

### 7.1 Session Management
- **Web Sessions**: 24 jam, auto-refresh
- **POS Sessions**: Tied to shift, auto-logout after shift
- **Device Binding**: POS sessions tied to device ID

### 7.2 Data Access Control
```mermaid
graph TD
    A[Request] --> B{Valid Token?}
    B -->|No| C[401 Unauthorized]
    B -->|Yes| D{Correct Tenant?}
    D -->|No| E[403 Forbidden]
    D -->|Yes| F{Plan Allows Feature?}
    F -->|No| G[402 Payment Required]
    F -->|Yes| H[Process Request]
```

---

## 8. Onboarding Checklist

### For New Owners:
- [ ] Account created & verified
- [ ] Payment method added
- [ ] First tenant configured
- [ ] First staff member added
- [ ] Sample products created
- [ ] Test transaction completed
- [ ] Mobile app downloaded (optional)

### For New Staff:
- [ ] PIN received from owner
- [ ] Successful first login
- [ ] POS interface tour completed
- [ ] First transaction processed
- [ ] Clock-in/clock-out understood

---

## 9. Success Metrics

### Key User Actions to Track:
1. **Registration Completion Rate**
2. **Time to First Transaction**
3. **Daily Active POS Users**
4. **Plan Upgrade Rate**
5. **Feature Adoption Rate**
6. **Customer Support Tickets**

### Health Indicators:
- Average session duration
- Transactions per shift
- User retention rate
- Plan downgrade rate
- Payment failure rate