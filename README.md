# POS SIP - Multi-tenant POS System

Boilerplate untuk sistem POS multi-tenant dengan subscription packages.

## Tech Stack
- **API**: Hono + Bun + TypeScript
- **Web**: Next.js 14 + TypeScript  
- **Container**: Docker + Docker Compose
- **Monorepo**: Turborepo

## Quick Start

**Option 1: Full Docker**
```bash
npm install
npm run docker:up
```

**Option 2: Development (DB di Docker, Apps local)**
```bash
npm install
npm run dev:db    # Start database only
npm run dev       # Start apps in development
```

## Services
- **API**: http://localhost:3001
- **Web**: http://localhost:3000

## Structure
```
pos-sip/
├── apps/
│   ├── api/     # Hono API server
│   └── web/     # Next.js web app
├── packages/    # Shared packages
└── docker-compose.yml
```