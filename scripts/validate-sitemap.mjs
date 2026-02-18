import process from 'node:process';
import { load } from 'cheerio';

const BASE_URL = (process.argv[2] || process.env.SITEMAP_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const SAMPLE_LIMIT = Number(process.env.SITEMAP_VALIDATE_SAMPLE_SIZE || 12);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function stripTrailingSlash(url) {
  return url.replace(/\/$/, '') || url;
}

function parseSitemap(xml) {
  const blocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/gi)];
  return blocks.map((match) => {
    const block = match[1];
    const locMatch = block.match(/<loc>([\s\S]*?)<\/loc>/i);
    const lastmodMatch = block.match(/<lastmod>([\s\S]*?)<\/lastmod>/i);
    return {
      loc: locMatch?.[1]?.trim() || '',
      lastmod: lastmodMatch?.[1]?.trim() || ''
    };
  });
}

async function fetchText(target) {
  const response = await fetch(target, { redirect: 'follow' });
  const text = await response.text();
  return { response, text };
}

async function validateRoute(url, origin) {
  const page = await fetchText(url);
  assert(page.response.status < 400, `URL check failed (${page.response.status}): ${url}`);

  const contentType = page.response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return;

  const $ = load(page.text);
  const canonical = $('link[rel="canonical"]').attr('href');
  assert(canonical, `Missing canonical on ${url}`);

  const canonicalUrl = new URL(canonical, origin).toString();
  const normalizedCanonical = stripTrailingSlash(canonicalUrl);
  const normalizedUrl = stripTrailingSlash(url);
  assert(normalizedCanonical === normalizedUrl, `Canonical mismatch on ${url} -> ${canonicalUrl}`);
}

async function main() {
  const sitemapUrl = `${BASE_URL}/sitemap.xml`;
  const { response, text } = await fetchText(sitemapUrl);

  assert(response.status === 200, `Sitemap returned ${response.status}`);
  assert(/<urlset[\s>]/i.test(text), 'Sitemap does not contain a urlset root');

  const entries = parseSitemap(text);
  assert(entries.length > 0, 'Sitemap has no URL entries');

  const urls = entries.map((entry) => entry.loc);
  const uniqueCount = new Set(urls).size;
  assert(uniqueCount === urls.length, 'Sitemap contains duplicate URLs');

  for (const entry of entries) {
    assert(entry.loc, 'Sitemap has empty <loc> entry');
    assert(entry.lastmod, `Sitemap missing <lastmod> for ${entry.loc}`);
  }

  const baseHost = new URL(BASE_URL).host;
  entries.forEach((entry) => {
    const host = new URL(entry.loc).host;
    assert(host === baseHost, `Sitemap host mismatch (${host} != ${baseHost})`);
  });

  const sampleEntries = entries.slice(0, Math.max(1, SAMPLE_LIMIT));
  for (const entry of sampleEntries) {
    await validateRoute(entry.loc, BASE_URL);
  }

  console.log(
    `Sitemap validation passed for ${BASE_URL}. Checked ${sampleEntries.length}/${entries.length} URL(s).`
  );
}

main().catch((error) => {
  console.error(`Sitemap validation failed: ${error.message}`);
  process.exit(1);
});
