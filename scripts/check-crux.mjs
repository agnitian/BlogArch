import process from 'node:process';

const apiKey = process.env.CRUX_API_KEY || '';
const targetUrl = process.argv[2] || process.env.CRUX_URL || process.env.PRODUCTION_SITE_URL || '';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  if (!apiKey) {
    console.log('Skipping CrUX check: CRUX_API_KEY is not set.');
    return;
  }

  assert(targetUrl, 'CrUX check requires a target URL argument or CRUX_URL env var.');

  const response = await fetch(
    `https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: targetUrl })
    }
  );

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`CrUX API request failed (${response.status}): ${details}`);
  }

  const data = await response.json();
  const metrics = data.record?.metrics || {};
  const lcp = metrics.largest_contentful_paint?.percentiles?.p75;
  const cls = metrics.cumulative_layout_shift?.percentiles?.p75;
  const inp = metrics.interaction_to_next_paint?.percentiles?.p75;

  assert(typeof lcp === 'number', 'CrUX response missing LCP p75');
  assert(typeof cls === 'number', 'CrUX response missing CLS p75');
  assert(typeof inp === 'number', 'CrUX response missing INP p75');

  console.log(`CrUX (${targetUrl}) => LCP p75: ${lcp}ms, CLS p75: ${cls}, INP p75: ${inp}ms`);

  if (lcp > 2500 || cls > 0.1 || inp > 200) {
    throw new Error('CrUX threshold regression detected (LCP/CLS/INP exceeded target).');
  }
}

main().catch((error) => {
  console.error(`CrUX check failed: ${error.message}`);
  process.exit(1);
});
