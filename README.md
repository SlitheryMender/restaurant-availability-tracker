# Restaurant Availability Tracker

A full-stack application that monitors restaurant availability on DoorDash and alerts operations teams to discrepancies between expected and actual availability states.

## Project Structure

```
.
├── packages/
│   ├── shared/          # Shared TypeScript types and utilities
│   ├── pipeline/        # Data collection pipeline
│   └── web/            # Next.js frontend dashboard
├── package.json
├── turbo.json
├── ARCHITECTURE.md     # Production architecture documentation
└── README.md
```

## Features

- **Data Pipeline**: Automated scraping of restaurant availability from DoorDash
- **Web Dashboard**: Real-time monitoring interface for operations teams
- **Mismatch Detection**: Visual alerts when expected vs actual availability differs
- **Historical Tracking**: Time-series data for availability patterns

## Quick Start

### Prerequisites

- Node.js 18+
- npm 9+

### Installation

```bash
npm install
npm run build
```

### Running the Pipeline

#### For first run, seed the DB with initial values.
```bash
# Seed database first (one-time setup)
npm run pipeline:seed
```

The pipeline now supports multiple execution modes:

#### Option 1: Quick Start (Full Mode - Default)
```bash

# Run complete pipeline (orchestrator + worker)
npm run pipeline:run
```

#### Option 2: Separate Orchestrator and Worker
```bash
# Terminal 1 - Orchestrator (fetches restaurants from DB)
npm run pipeline:orchestrate

# Terminal 2 - Worker (processes restaurants)
npm run pipeline:work

# You can run multiple workers in parallel for faster processing
```

#### Option 3: Individual Commands
```bash
# Seed database with restaurants from config
npm run pipeline:seed

# Run orchestrator only
npm run pipeline:orchestrate

# Run worker only
npm run pipeline:work

# Run legacy mode (backward compatibility)
npm run pipeline:legacy
```

#### Production Scheduling
```bash
# In production, schedule with cron:
# */15 * * * * cd /path/to/project && npm run pipeline:run
```

### Running the Web Dashboard

```bash
npm run web:dev
```

Open [http://localhost:3000](http://localhost:3000) to view the dashboard.

## Development

```bash
# Run all packages in dev mode
npm run dev

# Build all packages
npm run build

# Run tests
npm run test

# Lint code
npm run lint
```

## Architecture

### POC Architecture (Current)

The POC now uses an orchestrator/worker pattern that mirrors the production architecture:

```
┌─────────────────────────────────────┐
│   Database (SQLite)                 │
│   - restaurants (seeded from config)│
│   - availability_snapshots          │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│   Orchestrator                      │
│   - Fetches restaurants from DB     │
│   - Reports statistics              │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│   Worker                            │
│   - Fetches restaurants from DB     │
│   - Scrapes availability (for-loop) │
│   - Stores snapshots in DB          │
└─────────────────────────────────────┘
```

**Key Benefits:**
- Database as single source of truth
- Separation of orchestration and execution
- Easy to scale (multiple workers can run in parallel)
- Mirrors production architecture (ready for SQS migration)

## Technology Stack

- **Backend**: Node.js, TypeScript, Playwright
- **Frontend**: Next.js 14, React, Tailwind CSS
- **Database**: SQLite (MVP), PostgreSQL (production)
- **Build**: Turborepo monorepo

## License

MIT
