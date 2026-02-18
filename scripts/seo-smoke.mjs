import process from 'node:process';
import { load } from 'cheerio';

const BASE_URL = (process.argv[2] || process.env.SEO_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const REQUIRED_INDEXED_ROUTES = ['/', '/post/building-scalable-react-apps', '/author/jane-doe'];
const NOINDEX_ROUTES = ['/create', '/edit/1'];

function toAbsolute(input) {
  return new URL(input, `${BASE_URL}/`).toString();
}

function normalizeUrl(url) {
  const parsed = new URL(url);
  const path = parsed.pathname === '/' ? '/' : parsed.pathname.replace(/\/$/, '');
  return `${parsed.origin}${path}`;
}

function metaContent($, selector) {
  return ($(selector).attr('content') || '').trim();
}

function parseJsonLd($) {
  const json = [];

  $('script[type="application/ld+json"]').each((_index, el) => {
    const raw = $(el).text().trim();
    if (!raw) return;
    try {
      json.push(JSON.parse(raw));
    } catch (error) {
      throw new Error(`Invalid JSON-LD block: ${error.message}`);
    }
  });

  return json;
}

function collectSchemaTypes(node, bucket = new Set()) {
  if (!node) return bucket;
  if (Array.isArray(node)) {
    node.forEach((item) => collectSchemaTypes(item, bucket));
    return bucket;
  }
  if (typeof node !== 'object') return bucket;

  const nodeType = node['@type'];
  if (typeof nodeType === 'string') bucket.add(nodeType);
  if (Array.isArray(nodeType)) nodeType.forEach((item) => typeof item === 'string' && bucket.add(item));

  Object.values(node).forEach((value) => collectSchemaTypes(value, bucket));
  return bucket;
}

async function fetchText(pathname) {
  const target = toAbsolute(pathname);
  const response = await fetch(target, { redirect: 'follow' });
  const text = await response.text();
  return { target, response, text };
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkIndexedRoute(pathname, titleSet) {
  const { target, response, text } = await fetchText(pathname);
  assert(response.status === 200, `Expected 200 for ${pathname}, got ${response.status}`);

  const $ = load(text);
  const title = $('title').text().trim();
  const description = metaContent($, 'meta[name="description"]');
  const canonical = $('link[rel="canonical"]').attr('href') || '';
  const ogTitle = metaContent($, 'meta[property="og:title"]');
  const ogDescription = metaContent($, 'meta[property="og:description"]');
  const ogUrl = metaContent($, 'meta[property="og:url"]');
  const twitterCard = metaContent($, 'meta[name="twitter:card"]');

  assert(title.length >= 10, `${pathname}: missing/short <title>`);
  assert(description.length >= 30, `${pathname}: missing/short meta description`);
  assert(canonical, `${pathname}: missing canonical link`);
  assert(ogTitle, `${pathname}: missing og:title`);
  assert(ogDescription, `${pathname}: missing og:description`);
  assert(twitterCard, `${pathname}: missing twitter:card`);

  const expectedCanonical = normalizeUrl(target);
  const canonicalUrl = normalizeUrl(toAbsolute(canonical));
  assert(canonicalUrl === expectedCanonical, `${pathname}: canonical mismatch (${canonicalUrl} != ${expectedCanonical})`);

  if (ogUrl) {
    const normalizedOgUrl = normalizeUrl(toAbsolute(ogUrl));
    assert(normalizedOgUrl === expectedCanonical, `${pathname}: og:url mismatch (${normalizedOgUrl} != ${expectedCanonical})`);
  }

  assert(!titleSet.has(title), `${pathname}: duplicate title detected (${title})`);
  titleSet.add(title);

  const jsonLd = parseJsonLd($);
  assert(jsonLd.length > 0, `${pathname}: missing JSON-LD`);

  const schemaTypes = collectSchemaTypes(jsonLd);

  if (pathname === '/') {
    assert(schemaTypes.has('WebSite'), `${pathname}: missing WebSite schema`);
  }

  if (pathname.startsWith('/post/')) {
    assert(schemaTypes.has('BlogPosting'), `${pathname}: missing BlogPosting schema`);
    assert(schemaTypes.has('BreadcrumbList'), `${pathname}: missing BreadcrumbList schema`);
    assert(schemaTypes.has('Person'), `${pathname}: missing Person schema`);
  }

  if (pathname.startsWith('/author/')) {
    assert(schemaTypes.has('ProfilePage'), `${pathname}: missing ProfilePage schema`);
    assert(schemaTypes.has('Person'), `${pathname}: missing Person schema`);
  }
}

async function checkNoindexRoute(pathname) {
  const { response, text } = await fetchText(pathname);
  assert(response.status === 200, `Expected 200 for ${pathname}, got ${response.status}`);
  const $ = load(text);
  const robots = metaContent($, 'meta[name="robots"]').toLowerCase();
  assert(robots.includes('noindex'), `${pathname}: missing noindex robots directive`);
}

async function checkRobotsAndSitemap() {
  const robots = await fetchText('/robots.txt');
  assert(robots.response.status === 200, `robots.txt returned ${robots.response.status}`);
  assert(robots.text.includes('Disallow: /create'), 'robots.txt missing /create disallow rule');
  assert(robots.text.includes('Disallow: /edit'), 'robots.txt missing /edit disallow rule');
  assert(robots.text.includes('Sitemap:'), 'robots.txt missing sitemap directive');

  const sitemap = await fetchText('/sitemap.xml');
  assert(sitemap.response.status === 200, `sitemap.xml returned ${sitemap.response.status}`);
  assert(/<urlset[\s>]/i.test(sitemap.text), 'sitemap.xml is not a valid urlset');
  assert(/\/post\//i.test(sitemap.text), 'sitemap.xml has no post URLs');
}

async function main() {
  const titleSet = new Set();
  const checks = [];

  for (const route of REQUIRED_INDEXED_ROUTES) {
    checks.push(checkIndexedRoute(route, titleSet));
  }
  for (const route of NOINDEX_ROUTES) {
    checks.push(checkNoindexRoute(route));
  }
  checks.push(checkRobotsAndSitemap());

  await Promise.all(checks);
  console.log(`SEO smoke checks passed for ${BASE_URL}`);
}

main().catch((error) => {
  console.error(`SEO smoke checks failed: ${error.message}`);
  process.exit(1);
});
