# Modern Blog Architect

A production-style blog platform built with a server-rendered Next.js frontend and an Express + MongoDB backend API.

This project is designed around three goals:
- Crawlable and indexable pages for SEO.
- Fast Core Web Vitals.
- Stable publishing flow with image upload support.

## Important Reality Check About "100% Reach" and "#1 Rank"
No framework can guarantee #1 ranking or 100% reach on Google. Search ranking depends on competition, content quality, authority, links, freshness, and search intent fit.

What this project can do is maximize your technical ranking potential and remove common SEO blockers.

## Table of Contents
1. Architecture Overview
2. Project Structure
3. End-to-End Working Flow
4. Backend Deep Dive
5. Beginner Setup Guide
6. Environment Variables Reference
7. SEO System Explained
8. Performance and Core Web Vitals
9. QA and Automation
10. Deployment (Cloud Run)
11. Troubleshooting
12. Practical Plan to Maximize Google Reach

## 1. Architecture Overview

```text
User Browser
   |
   v
Next.js App Router (SSR pages, metadata, schema, sitemap, robots)
   |                    \
   |                     -> /api/rum/web-vitals (RUM metrics endpoint)
   |
   +--> Server-side data fetch (lib/posts.ts) --> Express API (backend/server.js)
                                                |
                                                +--> MongoDB (primary storage)
                                                |
                                                +--> In-memory fallback (if Mongo unavailable)
                                                |
                                                +--> Image pipeline (multer + sharp + uploads/)
```

Main runtime parts:
- Frontend app: `app/` + `components/` + `lib/`
- Backend API: `backend/server.js` + `backend/models/Post.js`
- SEO/QA scripts: `scripts/`
- CI workflows: `.github/workflows/`

## 2. Project Structure

```text
app/
  layout.tsx                 # Global metadata, header, analytics, web-vitals reporter
  page.tsx                   # Home page (SSR)
  post/[slug]/page.tsx       # Post page (SSR + JSON-LD + TOC + semantic HTML)
  author/[slug]/page.tsx     # Author page (SSR + schema)
  create/page.tsx            # Create page (noindex)
  edit/[id]/page.tsx         # Edit page (noindex)
  sitemap.ts                 # Dynamic sitemap.xml
  robots.ts                  # Dynamic robots.txt
  api/rum/web-vitals/route.ts# RUM ingestion endpoint

backend/
  server.js                  # Express server and API routes
  models/Post.js             # MongoDB model
  uploads/                   # Processed images stored here

components/
  PostForm.tsx               # Editor form and publish UX
  MediaUploader.tsx          # File upload and URL image import flow
  OptimizedImage.tsx         # Next Image wrapper with CLS-safe defaults
  SchemaWrapper.tsx          # JSON-LD injection
  TableOfContents.tsx        # Auto TOC from markdown headings
  WebVitalsReporter.tsx      # Client-side Core Web Vitals reporter

lib/
  posts.ts                   # Server-side data access and fallback logic
  seo.ts                     # Canonical URLs and metadata builders
  schema.ts                  # Structured data graph builders
  config.ts                  # SITE_URL and API_BASE_URL resolution
```

## 3. End-to-End Working Flow

### A) Reader flow (`/post/:slug`)
1. User opens a post URL.
2. Next.js renders the page on the server.
3. Server fetches post data through `lib/posts.ts`.
4. `generateMetadata` builds title, description, canonical, Open Graph, Twitter tags.
5. `SchemaWrapper` injects JSON-LD graph (BlogPosting, BreadcrumbList, Person, etc.).
6. Final HTML is returned fully rendered, so crawlers can parse content without client JS.

### B) Publish flow (`/create`)
1. User fills title, description, content, author, and optional image.
2. Image options:
   - File upload -> `POST /api/upload` -> image processed by Sharp -> saved under `backend/uploads/`.
   - URL upload -> `POST /api/upload-url` -> backend fetches and normalizes image.
   - If backend image proxy fails, client falls back to direct image hotlink preview.
3. User clicks Publish.
4. Frontend calls `POST /api/posts`.
5. Backend writes to MongoDB if available.
6. If MongoDB is not connected, backend falls back to in-memory post storage.
7. User is redirected to `/post/:slug`.
8. If backend itself is unreachable, frontend falls back to browser `localStorage` so authoring still works locally.

### C) Crawl and indexing flow
1. Search bots read `robots.txt` from `app/robots.ts`.
2. Bots fetch `sitemap.xml` from `app/sitemap.ts`.
3. Sitemap lists homepage, post pages, author pages, and `lastModified`.
4. Bots crawl canonical URLs and index server-rendered HTML.

## 4. Backend Deep Dive

Backend entry: `backend/server.js`

### Middleware stack
- `trust proxy` enabled for correct host/protocol behind reverse proxies.
- Canonical host + HTTPS redirect logic in production.
- `compression` for gzip responses.
- `cors` for cross-origin frontend API calls.
- `express.json()` for JSON payloads.
- Static `uploads/` route with long immutable cache headers.

### Data storage modes
The API has two runtime modes:

1. MongoDB mode (primary)
- If `MONGO_URI` is set and Mongo connects, all CRUD uses MongoDB.

2. In-memory mode (fallback)
- If Mongo is unavailable, posts are stored in memory.
- This keeps development functional.
- Data in memory is lost when backend restarts.

Client resilience behavior:
- In `services/api.ts`, if backend requests fail, the frontend falls back to `localStorage` sample data and local CRUD behavior.
- This prevents editor lockup during local backend downtime.

### Image processing pipeline
- Accepts input via file upload or remote URL.
- Validates that content is image-like.
- Normalizes to WebP format.
- Resizes to max width 1200px (without enlargement).
- Returns `{ url, width, height }`.

### API routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/posts` | List posts |
| `GET` | `/api/posts/:id` | Get post by ID |
| `GET` | `/api/posts/slug/:slug` | Get post by slug |
| `POST` | `/api/posts` | Create post |
| `PUT` | `/api/posts/:id` | Update post |
| `DELETE` | `/api/posts/:id` | Delete post |
| `POST` | `/api/upload` | Upload image file |
| `POST` | `/api/upload-url` | Fetch and process remote image URL |
| `GET` | `/sitemap.xml` | Backend sitemap (API service side) |
| `GET` | `/robots.txt` | Backend robots (API service side) |

Note:
- Primary frontend SEO endpoints are generated in Next (`app/sitemap.ts`, `app/robots.ts`).
- Backend sitemap/robots are useful when backend runs as standalone service.

## 5. Beginner Setup Guide (Step by Step)

### Prerequisites
- Node.js 20+ (LTS recommended)
- npm
- MongoDB (local install, Docker, or Atlas)

### Step 1: Install dependencies
From project root:

```bash
npm install
npm --prefix backend install
```

### Step 2: Configure backend env
Create `backend/.env`:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/blog_app_db
SITE_URL=http://localhost:5000
CANONICAL_HOST=
FORCE_HTTPS=false
```

### Step 3: Configure frontend env
Create `.env.local` in root:

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000
SITE_URL=http://localhost:3000

NEXT_PUBLIC_API_BASE_URL=http://localhost:5000
API_BASE_URL=http://localhost:5000

NEXT_PUBLIC_GA_MEASUREMENT_ID=
GOOGLE_SITE_VERIFICATION=
NEXT_PUBLIC_RUM_ENDPOINT=/api/rum/web-vitals

CANONICAL_HOST=
FORCE_HTTPS=false
```

### Step 4: Start MongoDB

Option A: Local service (Windows)
- Start MongoDB service from Services app, or run `mongod` if installed manually.

Option B: Docker

```bash
docker run -d --name blog-mongo -p 27017:27017 mongo:7
```

Option C: MongoDB Atlas
- Use Atlas connection string in `MONGO_URI`.
- Ensure network access and user credentials are configured.

### Step 5: Run app
From root:

```bash
npm run dev
```

This starts:
- Next.js frontend
- Express backend

### Step 6: Verify local setup
- Frontend: `http://localhost:3000` (or next available port)
- Backend list: `http://localhost:5000/api/posts`
- Create a post from `/create`.
- Open generated `/post/:slug`.

## 6. Environment Variables Reference

### Frontend and Next server

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Yes (prod) | Public canonical site URL |
| `SITE_URL` | Recommended | Server-side base URL fallback |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | Client-side API base |
| `API_BASE_URL` | Recommended | Server-side API base for SSR fetches |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional | GA4 Measurement ID |
| `GOOGLE_SITE_VERIFICATION` | Optional | Search Console verification token |
| `NEXT_PUBLIC_RUM_ENDPOINT` | Optional | Override web-vitals endpoint |
| `CANONICAL_HOST` | Optional | Host enforced by middleware in production |
| `FORCE_HTTPS` | Optional | `true` to force https in production |
| `API_FETCH_TIMEOUT_MS` | Optional | SSR backend fetch timeout in ms |
| `RUM_FORWARD_URL` | Optional | Forward RUM metrics to external collector |

### Backend

| Variable | Required | Description |
|---|---|---|
| `PORT` | Optional | Express port (default 5000) |
| `MONGO_URI` | Recommended | MongoDB connection URI |
| `SITE_URL` | Recommended (prod) | Backend absolute URL for sitemap/assets |
| `CANONICAL_HOST` | Optional | Host redirection target |
| `FORCE_HTTPS` | Optional | HTTPS redirect toggle |

## 7. SEO System Explained

### 7.1 Indexability
- Post URLs (`/post/:slug`) are server-rendered with full HTML.
- Create/edit routes are explicitly `noindex`.
- Canonical URL tags are generated per route.

### 7.2 Metadata quality
- Dynamic metadata generated from post data:
  - title
  - description
  - canonical
  - Open Graph
  - Twitter cards
- Author pages have dedicated metadata.

### 7.3 Structured data (JSON-LD)
The schema graph is built in `lib/schema.ts` and rendered with `SchemaWrapper`.

Supported entities:
- `WebSite`
- `Organization`
- `BlogPosting`
- `BreadcrumbList`
- `Person`
- `ProfilePage` (author pages)
- `FAQPage` (when markdown includes question headings)

### 7.4 Semantic HTML for crawlers
- Single main `<h1>` for article title.
- Markdown headings normalized with stable IDs.
- Table of Contents generated from headings.
- Dedicated `<aside>` for TOC.

### 7.5 Robots and sitemap
- `app/robots.ts`: blocks low-value routes (`/api`, `/create`, `/edit`).
- `app/sitemap.ts`: dynamic URLs with lastmod, priority, changefreq.

### 7.6 Canonical host and protocol consistency
- `middleware.ts` handles host/protocol redirects in production.
- Prevents duplicate-index variants (http vs https, non-www vs www).

## 8. Performance and Core Web Vitals

Implemented optimizations:
- SSR for primary content.
- Next Image optimization with allowed qualities (`next.config.mjs`).
- Explicit image aspect ratio handling through `OptimizedImage`.
- Compression enabled in Next and Express.
- Immutable cache headers for static assets and uploads.
- RUM instrumentation for CLS, INP, LCP, FCP, TTFB.
- Build-time bundle optimization (`optimizePackageImports` for `lucide-react`).

## 9. QA and Automation

### Local commands

```bash
npm run build
npm run seo:smoke
npm run seo:sitemap:check
npm run qa:seo
npm run qa:lighthouse
npm run qa:all
```

Optional CrUX check:

```bash
CRUX_API_KEY=your_key npm run seo:crux -- https://your-domain.com
```

### CI workflows
- `.github/workflows/seo-perf-ci.yml`
  - Build
  - SEO smoke checks
  - Sitemap validation
  - Lighthouse CI assertions
- `.github/workflows/sitemap-monitor.yml`
  - Scheduled production checks
  - Optional CrUX regression checks

## 10. Deployment (Cloud Run)

Manifest files:
- `deploy/cloudrun/frontend.service.yaml`
- `deploy/cloudrun/backend.service.yaml`

The manifests already include:
- minimum instances to reduce crawl misses from cold starts
- concurrency and timeout tuning
- canonical host and https env wiring
- SEO env placeholders

Deploy commands:

```bash
gcloud run services replace deploy/cloudrun/frontend.service.yaml --region=REGION
gcloud run services replace deploy/cloudrun/backend.service.yaml --region=REGION
```

Secrets to configure:
- `google-site-verification`
- `mongo-uri`

## 11. Troubleshooting

### `ERR_CONNECTION_REFUSED` for `http://localhost:5000`
Cause:
- Backend not running or wrong API base URL.

Fix:
- Start backend via `npm run dev` from root.
- Ensure `NEXT_PUBLIC_API_BASE_URL` and `API_BASE_URL` point to correct backend URL.
- Check port conflicts on 5000.

### Next Image warning about unconfigured qualities
Cause:
- Using `quality=80` without `images.qualities`.

Fix:
- Already configured in `next.config.mjs`:
  - `qualities: [60, 75, 80, 90]`

### Publish works but data disappears after restart
Cause:
- MongoDB unavailable, backend running in in-memory fallback mode.

Fix:
- Start MongoDB and set valid `MONGO_URI`.

### SEO metadata not matching production domain
Cause:
- `NEXT_PUBLIC_SITE_URL` and `SITE_URL` misconfigured.

Fix:
- Set both to your production domain and redeploy.

## 12. Practical Plan to Maximize Google Reach

Again: no one can promise #1 rank. The best strategy is strong technical SEO plus strong content and authority.

### Phase 1: Technical baseline (must-have)
1. Keep SSR pages healthy and crawlable.
2. Keep canonical, metadata, and JSON-LD valid.
3. Pass Lighthouse SEO and Core Web Vitals thresholds.
4. Submit sitemap to Search Console.
5. Enforce canonical host/protocol redirects.

### Phase 2: Content system
1. Build topical clusters, not isolated posts.
2. Map each post to a primary search intent.
3. Use clear headings, FAQ sections, and internal links.
4. Update old posts regularly with fresh examples and dates.
5. Avoid thin/duplicate content.

### Phase 3: Authority and trust
1. Publish author pages and maintain author consistency.
2. Earn relevant backlinks from quality sites.
3. Improve brand mentions and social distribution.
4. Add unique insights, code samples, benchmarks, and original visuals.

### Phase 4: Measurement and iteration
1. Track indexed pages in Search Console.
2. Track CTR and query impressions.
3. Track CrUX and RUM web-vitals trends.
4. Improve low-CTR pages with better title/description testing.
5. Repeat monthly.

If you execute all four phases consistently, this codebase can support very strong ranking potential.
