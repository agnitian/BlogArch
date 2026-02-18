import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface WebVitalPayload {
  name: string;
  value: number;
  rating?: string;
  delta?: number;
  id?: string;
  navigationType?: string;
  path?: string;
  href?: string;
  ts?: number;
  attribution?: unknown;
}

function isValidPayload(payload: unknown): payload is WebVitalPayload {
  if (!payload || typeof payload !== 'object') return false;
  const metric = payload as WebVitalPayload;
  return typeof metric.name === 'string' && Number.isFinite(metric.value);
}

function toSafeMetric(metric: WebVitalPayload, req: NextRequest) {
  return {
    ...metric,
    value: Number(metric.value),
    delta: typeof metric.delta === 'number' ? metric.delta : undefined,
    rating: metric.rating || 'unknown',
    ts: metric.ts || Date.now(),
    ip:
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown',
    userAgent: req.headers.get('user-agent') || 'unknown'
  };
}

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    if (!isValidPayload(payload)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid metric payload.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const metric = toSafeMetric(payload, req);
    console.log('[RUM][WebVitals]', JSON.stringify(metric));

    const forwardUrl = process.env.RUM_FORWARD_URL;
    if (forwardUrl) {
      fetch(forwardUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(metric),
        keepalive: true
      }).catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : 'unknown';
        console.warn(`[RUM][WebVitals] forward failed: ${reason}`);
      });
    }

    return NextResponse.json({ ok: true }, { status: 202, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown';
    return NextResponse.json(
      { ok: false, error: `Failed to process metric: ${reason}` },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function GET() {
  return NextResponse.json({ ok: true, status: 'web-vitals-endpoint' }, { headers: { 'Cache-Control': 'no-store' } });
}
