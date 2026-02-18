# Cloud Run Deployment (SEO-Hardened)

These manifests are tuned for stable crawl/index behavior:
- `minScale=1` to reduce cold-start crawl misses.
- explicit `containerConcurrency`, `timeoutSeconds`, and memory limits.
- canonical host + HTTPS enforcement through env (`CANONICAL_HOST`, `FORCE_HTTPS`).
- SEO env wiring (`SITE_URL`, `NEXT_PUBLIC_SITE_URL`, GA4, Search Console verification).

## Deploy Frontend

```bash
gcloud run services replace deploy/cloudrun/frontend.service.yaml --region=REGION
```

## Deploy Backend

```bash
gcloud run services replace deploy/cloudrun/backend.service.yaml --region=REGION
```

## Required Secrets

- `google-site-verification`
- `mongo-uri`

Example:

```bash
echo -n "YOUR_VALUE" | gcloud secrets create google-site-verification --data-file=-
echo -n "mongodb+srv://..." | gcloud secrets create mongo-uri --data-file=-
```

## Post-Deploy Checks

```bash
node scripts/seo-smoke.mjs https://www.example.com
node scripts/validate-sitemap.mjs https://www.example.com
```
