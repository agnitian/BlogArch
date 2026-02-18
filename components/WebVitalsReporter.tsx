'use client';

import { useEffect } from 'react';
import type { Metric } from 'web-vitals';
import { onCLS, onFCP, onINP, onLCP, onTTFB } from 'web-vitals/attribution';

declare global {
  interface Window {
    __WEB_VITALS_REGISTERED__?: boolean;
    gtag?: (...args: unknown[]) => void;
  }
}

const endpoint = process.env.NEXT_PUBLIC_RUM_ENDPOINT || '/api/rum/web-vitals';

function sendMetric(metric: Metric) {
  const payload = {
    name: metric.name,
    value: Number(metric.value.toFixed(4)),
    rating: metric.rating,
    delta: Number(metric.delta.toFixed(4)),
    id: metric.id,
    navigationType: metric.navigationType,
    path: window.location.pathname,
    href: window.location.href,
    ts: Date.now(),
    attribution: (metric as Metric & { attribution?: unknown }).attribution || null
  };

  const body = JSON.stringify(payload);

  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, new Blob([body], { type: 'application/json' }));
    } else {
      fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true
      }).catch(() => {});
    }
  } catch {
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true
    }).catch(() => {});
  }

  if (window.gtag) {
    const gaValue = metric.name === 'CLS' ? Math.round(metric.value * 1000) : Math.round(metric.value);
    window.gtag('event', metric.name, {
      event_category: 'Web Vitals',
      event_label: metric.id,
      value: gaValue,
      non_interaction: true,
      metric_id: metric.id,
      metric_value: metric.value,
      metric_delta: metric.delta
    });
  }
}

const WebVitalsReporter = () => {
  useEffect(() => {
    if (window.__WEB_VITALS_REGISTERED__) return;
    window.__WEB_VITALS_REGISTERED__ = true;

    onCLS(sendMetric);
    onINP(sendMetric);
    onLCP(sendMetric);
    onFCP(sendMetric);
    onTTFB(sendMetric);
  }, []);

  return null;
};

export default WebVitalsReporter;
