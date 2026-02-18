# Blog Web Application

Full-stack blog app with a Next.js App Router frontend (SSR/SSG-capable) and a Node.js + Express + MongoDB backend API.

## Architecture

- Frontend: Next.js App Router (`app/`)
- Backend: Express API (`backend/server.js`)
- Crawlable post URLs: `/post/[slug]` server-rendered HTML
- Dynamic route metadata: title, description, canonical, Open Graph, Twitter
- Structured data: JSON-LD rendered server-side on post pages
- Noindex routes: `/create`, `/edit/[id]`
- Dynamic crawl files: `app/sitemap.ts`, `app/robots.ts`

## Setup

1. Install frontend deps:
`npm install --legacy-peer-deps`
2. Install backend deps:
`cd backend && npm install`

## Environment

Frontend (`.env.local`):
`NEXT_PUBLIC_SITE_URL=https://your-domain.com`
`NEXT_PUBLIC_API_BASE_URL=https://api.your-domain.com`
`NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX`
`GOOGLE_SITE_VERIFICATION=your_google_verification_token`
`CANONICAL_HOST=www.your-domain.com`
`FORCE_HTTPS=true`

Backend (`backend/.env` or root `.env`):
`PORT=5000`
`MONGO_URI=mongodb://localhost:27017/blog_app_db`
`SITE_URL=https://api.your-domain.com`
`CANONICAL_HOST=api.your-domain.com`
`FORCE_HTTPS=true`

## Run

1. Start backend:
`cd backend && npm run dev`
2. Start frontend:
`npm run dev`

## Verify SSR for SEO

1. Open `/post/<slug>`.
2. View page source and verify:
- Full article HTML is present.
- `<title>`, meta description, canonical tags are present.
- JSON-LD script (`application/ld+json`) is present.

## QA Automation (SEO + Performance)

- SEO smoke checks (title/description/canonical/schema/robots):
`npm run seo:smoke`
- Sitemap validation:
`npm run seo:sitemap:check`
- CrUX threshold check (requires `CRUX_API_KEY`):
`npm run seo:crux -- https://your-domain.com`
- Full local QA gate:
`npm run qa:all`

CI workflows:
- `.github/workflows/seo-perf-ci.yml`: runs on push/PR, blocks regressions.
- `.github/workflows/sitemap-monitor.yml`: scheduled production sitemap + SEO checks.

## Web Vitals + Analytics

- GA4 client script loads only when `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set.
- Field web-vitals (CLS, INP, LCP, FCP, TTFB) are sent to:
`/api/rum/web-vitals`
- Endpoint logs metrics for Cloud Logging and can forward to external collector via:
`RUM_FORWARD_URL`

## Cloud Run Hardening

Deployment manifests:
- `deploy/cloudrun/frontend.service.yaml`
- `deploy/cloudrun/backend.service.yaml`

These include tuned settings for SEO reliability: `minScale`, `concurrency`, `timeout`, memory limits, canonical host envs, and HTTPS enforcement.
