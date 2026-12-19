# CloudWise — Multi-Cloud FinOps & Cost Optimizer

A complete, full-stack Cloud Computing hackathon application for estimating, monitoring, comparing (AWS vs Azure vs GCP), simulating, and optimizing multi-cloud infrastructure costs and carbon footprint.

## Tech Stack
- **Frontend (`frontend/`)**: React 18, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Backend (`backend/`)**: Node.js, Express, Zod validation, atomic local JSON persistence (`backend/data/db.json`) — zero external credentials required for hackathon demos (cleanly swappable for Supabase/PostgreSQL later)
- ## Architecture

![CloudWise Architecture](./<img width="7910" height="2150" alt="Vercel React Deployment Architecture-2026-12-19-211108" src="https://github.com/user-attachments/assets/7c610ea2-f7f7-4206-8fc8-f00589fe7ebf" />
)

## Features
1. **Overview Dashboard**: Live KPIs (Monthly Spend, Potential Savings, Fleet Efficiency Score, Carbon Footprint), spend trend vs optimized baseline & forecast (`7D / 30D / 3M / 12M`), provider donut chart, service breakdown bar chart, quick-apply savings actions, and live budget health strip.
2. **Cloud Resources (Full CRUD)**: Search, filter, sort, Add/Edit modals with real-time cost preview, Start/Stop toggle, one-click Right-Size, delete confirmation, and CSV export.
3. **Multi-Cloud Cost Calculator (AWS vs Azure vs GCP)**: Real-time backend pricing engine covering compute, OS licensing, managed Kubernetes, databases, storage tiers, egress, regions, and commitment models (`On-Demand`, `1Y/3Y Reserved`, `Spot`). Includes side-by-side comparison cards, grouped breakdown chart, carbon comparison, and saved scenarios.
4. **Optimization Center**: Dynamically analyzed savings recommendations (idle resources, right-sizing, spot migration, commitment plans, storage tiering). Applying a recommendation mutates the underlying resource and records savings in the ledger.
5. **What-If Scaling Simulator**: Interactive sliders and presets (`Balanced`, `Max Savings`, `Net-Zero Green`, `Viral Traffic Spike`) producing 12-month cost and CO₂e trajectories.
6. **Budgets & Alerts**: Create/edit/delete monthly budget caps by provider or environment with live burn-rate tracking, threshold markers, forecast breach warnings, and Recharts comparison chart.
7. **UX Extras**: Light/Dark mode toggle, responsive mobile navigation drawer, toast notifications, live API health indicator, and one-click Reset Demo Data.

## Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Run Backend (Terminal 1)
```bash
npm run dev:backend
# API runs on http://localhost:5000
```

### 3. Run Frontend (Terminal 2)
```bash
npm run dev:frontend
# App runs on http://localhost:5173 (proxies /api -> localhost:5000)
```

### Build Frontend for Production
```bash
npm run build
```

## REST API Endpoints
- `GET /api/health` — API health check
- `GET /api/catalog` — Regions, pricing models, storage tiers, DB engines
- `GET /api/dashboard?provider=ALL&range=12m` — Aggregated dashboard metrics & charts
- `GET /api/resources` | `POST /api/resources` | `PUT /api/resources/:id` | `DELETE /api/resources/:id`
- `PATCH /api/resources/:id/toggle` | `POST /api/resources/:id/rightsize`
- `POST /api/calculator/estimate` | `GET /api/calculator/saved` | `POST /api/calculator/saved` | `DELETE /api/calculator/saved/:id`
- `GET /api/optimizations` | `POST /api/optimizations/:id/apply` | `dismiss` | `restore`
- `GET /api/budgets` | `POST /api/budgets` | `PUT /api/budgets/:id` | `DELETE /api/budgets/:id`
- `POST /api/simulator/what-if` — 12-month FinOps & CO₂e projection
- `GET /api/export/csv` — Download inventory & cost CSV report
- `POST /api/demo/reset` — Restore initial demo dataset
