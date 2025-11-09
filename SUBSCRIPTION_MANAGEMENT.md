# Subscription Management System

Sistem manajemen subscription lengkap untuk POS-SIP dengan Redis optimization, real-time notifications, dan automated workflows.

## 📋 Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Subscription States](#subscription-states)
4. [Middleware System](#middleware-system)
5. [API Endpoints](#api-endpoints)
6. [Notification System](#notification-system)
7. [Background Jobs](#background-jobs)
8. [Redis Integration](#redis-integration)
9. [Feature Restrictions](#feature-restrictions)
10. [Error Handling](#error-handling)
11. [Admin Panel](#admin-panel)
12. [Installation](#installation)

## Overview

Sistem subscription management yang comprehensive untuk menangani:
- ✅ Trial periods (14 hari)
- ✅ Grace periods (7 hari setelah expired)
- ✅ Plan upgrades/downgrades
- ✅ Feature restrictions berdasarkan plan
- ✅ Automated notifications
- ✅ Data retention policies
- ✅ Real-time updates via Redis
- ✅ Performance optimization dengan caching

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Frontend      │    │   API Server     │    │   Background    │
│                 │    │                  │    │   Jobs          │
│ • Dashboard     │◄──►│ • Subscription   │◄──►│ • Daily Checks  │
│ • Billing       │    │   Middleware     │    │ • Notifications │
│ • Notifications │    │ • Rate Limiting  │    │ • Cleanup       │
└─────────────────┘    │ • Caching        │    └─────────────────┘
                       └──────────────────┘
                               │
                               ▼
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   PostgreSQL    │    │      Redis       │    │   Notification  │
│                 │    │                  │    │   Channels      │
│ • Users         │    │ • Sessions       │    │ • Email         │
│ • Subscriptions │    │ • Cache          │    │ • In-App        │
│ • Plans         │    │ • Rate Limits    │    │ • SMS           │
│ • Tenants       │    │ • Pub/Sub        │    │ • Push          │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## Subscription States

### State Flow Diagram

```
NEW USER
   ↓
TRIAL (14 days) ←─── start trial
   ↓ expired
EXPIRED → GRACE_PERIOD (7 days) ←─── payment failed
   ↓ grace expired           ↓ payment success
SUSPENDED ←─────────────────── ACTIVE
   ↓ 30 days                  ↓ expired
DATA_DELETED ←───────────────── GRACE_PERIOD
```

### State Descriptions

| State | Description | Access Level | Duration |
|-------|-------------|--------------|----------|
| `TRIAL` | Free trial period | Full access | 14 days |
| `ACTIVE` | Paid subscription | Full access | Per billing cycle |
| `EXPIRED` | Just expired | Limited access | Immediate → Grace |
| `GRACE_PERIOD` | After expiry | Very limited | 7 days |
| `SUSPENDED` | Account suspended | No access | 30 days retention |
| `PAYMENT_FAILED` | Payment issue | Limited access | Until resolved |
| `CANCELLED` | User cancelled | Access until end date | Until end date |

## Middleware System

### 1. Subscription Middleware

```typescript
// Apply to all protected routes
app.use('*', subscriptionMiddleware())

// Attach subscription info to context
interface SubscriptionInfo {
  status: SubscriptionStatus
  planName: string
  daysUntilExpiry: number
  limits: PlanLimits
  canAccess: (feature: PlanFeature) => boolean
  isWithinLimit: (limitType: keyof PlanLimits, currentCount: number) => boolean
}
```

### 2. Feature Protection

```typescript
// Require active subscription
app.use('/api/tenants', requireActiveSubscription(true)) // allow trial

// Require specific feature
app.use('/api/analytics/advanced', requireFeature(PlanFeature.ADVANCED_ANALYTICS))

// Check plan limits
app.post('/api/tenants', checkPlanLimit('maxTenants', getCurrentTenantCount))
```

### 3. Rate Limiting

```typescript
// Different limits per plan
const rateLimits = {
  FREE: { maxRequests: 100, windowSeconds: 60 },
  BASIC: { maxRequests: 500, windowSeconds: 60 },
  PRO: { maxRequests: 1000, windowSeconds: 60 },
  ENTERPRISE: { maxRequests: 5000, windowSeconds: 60 }
}
```

## API Endpoints

### Subscription Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/subscription/status` | Get current subscription status |
| `GET` | `/api/subscription/history` | Get subscription history |
| `GET` | `/api/subscription/plans` | Get available plans |
| `POST` | `/api/subscription/trial` | Start free trial |
| `POST` | `/api/subscription/upgrade` | Upgrade to higher plan |
| `POST` | `/api/subscription/downgrade` | Downgrade to lower plan |
| `POST` | `/api/subscription/cancel` | Cancel subscription |
| `POST` | `/api/subscription/reactivate` | Reactivate suspended account |
| `GET` | `/api/subscription/notifications` | Get notification preferences |
| `PATCH` | `/api/subscription/notifications` | Update notification preferences |

### Example Response

```json
{
  "success": true,
  "data": {
    "status": "ACTIVE",
    "planName": "Professional",
    "daysUntilExpiry": 15,
    "limits": {
      "maxTenants": 5,
      "maxProducts": 1000,
      "features": ["ADVANCED_ANALYTICS", "API_ACCESS"]
    },
    "usage": {
      "tenants": { "current": 2, "limit": 5 },
      "products": { "current": 234, "limit": 1000 }
    },
    "needsAttention": false,
    "warningMessage": null
  }
}
```

## Notification System

### Notification Types

```typescript
enum NotificationType {
  TRIAL_EXPIRING = 'TRIAL_EXPIRING',
  SUBSCRIPTION_EXPIRING = 'SUBSCRIPTION_EXPIRING', 
  SUBSCRIPTION_EXPIRED = 'SUBSCRIPTION_EXPIRED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  GRACE_PERIOD_ENDING = 'GRACE_PERIOD_ENDING',
  LOW_STOCK = 'LOW_STOCK',
  // ... more types
}
```

### Notification Timeline

| Days Before/After Expiry | Notification | Channels | Priority |
|--------------------------|--------------|----------|----------|
| -7 days | Subscription expiring | In-app, Email | Medium |
| -3 days | Subscription expiring | In-app, Email | High |
| -1 day | Subscription expiring | In-app, Email, SMS | Urgent |
| 0 (expired) | Grace period started | In-app, Email | Urgent |
| +3 days | Grace period warning | In-app, Email, SMS | Urgent |
| +6 days | Final warning | All channels | Critical |
| +7 days | Account suspended | All channels | Critical |

### Multi-Channel Support

```typescript
const channels = [
  NotificationChannel.IN_APP,    // Real-time via Redis pub/sub
  NotificationChannel.EMAIL,     // SMTP integration
  NotificationChannel.SMS,       // Twilio/AWS SNS
  NotificationChannel.PUSH       // FCM/APNs
]
```

## Background Jobs

### Daily Scheduler

```typescript
// Run every day at 00:00 UTC
async function runDailyChecks() {
  await checkExpiringSubscriptions()    // Send expiry reminders
  await checkExpiringTrials()          // Trial ending alerts
  await checkGracePeriods()            // Grace period warnings  
  await checkSuspendedAccounts()       // Data deletion cleanup
  await checkPaymentFailures()         // Retry failed payments
}
```

### Job Responsibilities

1. **Expiry Checks**: Scan for subscriptions expiring in 7, 3, 1 days
2. **Grace Period**: Monitor grace periods and suspend expired accounts
3. **Data Cleanup**: Delete data for accounts suspended > 30 days
4. **Notifications**: Send automated reminders and warnings
5. **Metrics**: Collect subscription analytics and health metrics

## Redis Integration

### Caching Strategy

```typescript
const CACHE_TTL = {
  SUBSCRIPTION_INFO: 300,    // 5 minutes
  PLAN_LIMITS: 1800,         // 30 minutes  
  USER_PERMISSIONS: 120,     // 2 minutes
  ANALYTICS_DATA: 120,       // 2 minutes
  RATE_LIMITS: 60           // 1 minute
}
```

### Session Management

- **JWT Alternative**: Redis-based sessions for better control
- **Multi-device**: Support multiple active sessions
- **Invalidation**: Instant logout on plan changes
- **Activity Tracking**: Monitor user behavior patterns

### Real-time Features

```typescript
// Pub/Sub channels
const CHANNELS = {
  SUBSCRIPTION_UPDATES: `subscription:${userId}`,
  PLAN_CHANGES: `plan_changes:${tenantId}`,
  SYSTEM_ALERTS: 'system:alerts'
}
```

## Feature Restrictions

### Plan Features

```typescript
enum PlanFeature {
  MULTIPLE_TENANTS = 'MULTIPLE_TENANTS',
  ADVANCED_ANALYTICS = 'ADVANCED_ANALYTICS', 
  API_ACCESS = 'API_ACCESS',
  CUSTOM_BRANDING = 'CUSTOM_BRANDING',
  PRIORITY_SUPPORT = 'PRIORITY_SUPPORT',
  ADVANCED_INVENTORY = 'ADVANCED_INVENTORY',
  TEAM_MANAGEMENT = 'TEAM_MANAGEMENT',
  UNLIMITED_PRODUCTS = 'UNLIMITED_PRODUCTS',
  UNLIMITED_ORDERS = 'UNLIMITED_ORDERS'
}
```

### Plan Limits

| Plan | Tenants | Products | Orders/Month | Features |
|------|---------|----------|--------------|----------|
| **Free** | 1 | 50 | 100 | Basic only |
| **Basic** | 1 | 500 | 1,000 | + Analytics |
| **Professional** | 5 | 2,000 | 10,000 | + API, Multi-tenant |
| **Enterprise** | Unlimited | Unlimited | Unlimited | All features |

### Restriction Implementation

```typescript
// Check feature access
if (!subscription.canAccess(PlanFeature.ADVANCED_ANALYTICS)) {
  return c.json({ 
    error: 'Upgrade required for advanced analytics',
    upgradeUrl: '/billing/upgrade'
  }, 403)
}

// Check plan limits  
if (!subscription.isWithinLimit('maxProducts', currentProductCount)) {
  return c.json({
    error: 'Product limit exceeded',
    current: currentProductCount,
    limit: subscription.limits.maxProducts
  }, 403)
}
```

## Error Handling

### Graceful Degradation

```typescript
// Fallback behavior when subscription service fails
try {
  const subscription = await getSubscriptionInfo(user.id)
  // ... normal flow
} catch (error) {
  console.error('Subscription service error:', error)
  // Allow basic access, log for investigation
  return createGuestSubscriptionInfo() 
}
```

### Payment Failure Recovery

```typescript
async function handlePaymentFailure(userId: string, amount: number) {
  // 1. Update subscription status
  await updateSubscriptionStatus(userId, 'PAYMENT_FAILED')
  
  // 2. Send notification
  await sendPaymentFailedNotification(userId, amount)
  
  // 3. Start grace period
  await startGracePeriod(userId, 7) // 7 days
  
  // 4. Schedule retry attempts
  await schedulePaymentRetry(userId, [1, 3, 7]) // days
}
```

## Admin Panel

### Subscription Monitoring

- **Real-time Dashboard**: Live subscription metrics
- **User Management**: View/modify user subscriptions
- **Grace Period Control**: Extend or modify grace periods
- **Bulk Operations**: Mass subscription updates
- **Analytics**: Revenue, churn, conversion metrics

### Admin Actions

```typescript
// Manual interventions
await SubscriptionManager.reactivateAccount(userId, planId)
await SubscriptionManager.extendGracePeriod(userId, additionalDays)
await SubscriptionManager.upgradePlan(userId, newPlanId, 'admin_upgrade')
await SubscriptionManager.suspendAccount(userId, 'POLICY_VIOLATION')
```

### Audit Trail

- **All Actions Logged**: Complete audit trail
- **Admin Attribution**: Track who made changes
- **Reason Codes**: Why actions were taken
- **Timeline View**: Chronological subscription history

## Installation

### 1. Install Dependencies

```bash
cd apps/api
bun add ioredis @types/ioredis
```

### 2. Environment Variables

```bash
# Add to .env
REDIS_HOST=localhost
REDIS_PORT=6379  
REDIS_PASSWORD=
REDIS_DB=0

# Notification settings
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password

# Subscription settings
TRIAL_PERIOD_DAYS=14
GRACE_PERIOD_DAYS=7
DATA_RETENTION_DAYS=30
```

### 3. Docker Setup

```yaml
# Add to docker-compose.yml
redis:
  image: redis:7-alpine
  ports:
    - "6379:6379"
  volumes:
    - redis_data:/data
  command: redis-server --appendonly yes --maxmemory 512mb --maxmemory-policy allkeys-lru
```

### 4. Database Migration

```bash
# Update Prisma schema with subscription tables
bun run db:push

# Seed initial plans
bun run db:seed
```

### 5. Start Services

```bash
# Start Redis
docker-compose up redis -d

# Start API server  
bun run dev

# Background jobs (separate process)
bun run jobs
```

## Testing

### Unit Tests

```typescript
describe('Subscription Middleware', () => {
  test('should allow trial users', async () => {
    const mockUser = { subscriptionStatus: 'TRIAL' }
    // Test implementation
  })
  
  test('should block expired users', async () => {
    const mockUser = { subscriptionStatus: 'EXPIRED' }
    // Test implementation  
  })
})
```

### Integration Tests

```typescript
describe('Subscription API', () => {
  test('should upgrade plan successfully', async () => {
    const response = await request(app)
      .post('/api/subscription/upgrade')
      .send({ planId: 'pro-plan' })
      .expect(200)
  })
})
```

## Monitoring & Metrics

### Key Metrics

- **Subscription Health**: Active, expired, grace period counts
- **Conversion Rates**: Trial to paid conversion  
- **Churn Analysis**: Cancellation patterns
- **Revenue Metrics**: MRR, ARR, upgrade revenue
- **System Performance**: API response times, cache hit rates

### Alerts

```typescript
// Set up monitoring alerts
if (subscriptionSystemHealth < 95%) {
  sendSlackAlert('Subscription system degraded')
}

if (trialConversionRate < 20%) {
  sendEmailAlert('Low trial conversion detected')  
}
```

## Security Considerations

### Data Protection

- **GDPR Compliance**: Right to deletion after retention period
- **PCI Compliance**: Secure payment data handling  
- **Access Control**: Role-based admin permissions
- **Audit Logs**: Immutable subscription change logs

### Rate Limiting

- **Plan-based Limits**: Different rates per subscription tier
- **Abuse Prevention**: Detect and block suspicious patterns
- **Fair Usage**: Prevent resource monopolization

## Performance Optimization

### Caching Strategy

```typescript
// Multi-level caching
1. Redis Cache (5 min TTL) → Fast access
2. Application Cache (1 min TTL) → Reduce Redis calls  
3. Database (Source of truth) → Fallback
```

### Database Optimization

- **Indexed Queries**: Optimize subscription lookups
- **Batch Operations**: Bulk background job processing
- **Connection Pooling**: Efficient database connections

## Troubleshooting

### Common Issues

1. **Subscription Not Loading**
   - Check Redis connectivity
   - Verify user authentication
   - Review middleware order

2. **Notifications Not Sending**  
   - Check SMTP configuration
   - Verify notification preferences
   - Review background job logs

3. **Plan Limits Not Enforcing**
   - Verify middleware placement
   - Check plan configuration
   - Review cache invalidation

### Debug Commands

```bash
# Check Redis connection
redis-cli ping

# View subscription cache
redis-cli keys "subscription:*"

# Monitor real-time events  
redis-cli psubscribe "*"
```

---

## 🎯 System Benefits

✅ **Automated Operations**: Minimal manual intervention required  
✅ **User-Friendly**: Grace periods prevent abrupt access loss  
✅ **Revenue Recovery**: Easy reactivation reduces churn  
✅ **Scalable**: Redis caching handles high traffic  
✅ **Compliant**: Data retention policies meet regulations  
✅ **Real-time**: Instant feedback and notifications  
✅ **Flexible**: Support multiple billing scenarios  
✅ **Monitored**: Comprehensive analytics and alerting  

This subscription management system provides a complete solution for SaaS billing with excellent user experience and operational efficiency.