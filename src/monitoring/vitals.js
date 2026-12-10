// Monitoreo continuo en el navegador: Core Web Vitals + errores no controlados.
// Se guardan en sessionStorage (se ven en el panel "Rendimiento" del administrador)
// y, si window.MESALISTA_METRICS_URL existe, se envían con sendBeacon.

import { onCLS, onFCP, onINP, onLCP, onTTFB } from 'web-vitals';

const KEY = 'mesalista:vitals';
const ERR_KEY = 'mesalista:errors';
const listeners = new Set();
let snapshot = { metrics: {}, errors: [] };

// Umbrales oficiales de web.dev (bueno / necesita mejora).
export const THRESHOLDS = { CLS: [0.1, 0.25], FCP: [1800, 3000], INP: [200, 500], LCP: [2500, 4000], TTFB: [800, 1800] };

export function rate(name, value) {
  const t = THRESHOLDS[name];
  if (!t) return 'good';
  if (value <= t[0]) return 'good';
  return value <= t[1] ? 'needs-improvement' : 'poor';
}

function load() {
  try {
    snapshot = { metrics: JSON.parse(sessionStorage.getItem(KEY) ?? '{}'), errors: JSON.parse(sessionStorage.getItem(ERR_KEY) ?? '[]') };
  } catch {
    snapshot = { metrics: {}, errors: [] };
  }
}
load();

function emit(next) {
  snapshot = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next.metrics));
    sessionStorage.setItem(ERR_KEY, JSON.stringify(next.errors));
  } catch {
    /* sin almacenamiento */
  }
  listeners.forEach((fn) => fn());
}

function beacon(payload) {
  const url = typeof window !== 'undefined' ? window.MESALISTA_METRICS_URL : '';
  if (url && navigator.sendBeacon) navigator.sendBeacon(url, JSON.stringify(payload));
}

export function recordMetric(metric) {
  const entry = { name: metric.name, value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value) / (metric.name === 'CLS' ? 1000 : 1), rating: rate(metric.name, metric.value) };
  emit({ ...snapshot, metrics: { ...snapshot.metrics, [metric.name]: entry } });
  beacon({ type: 'vital', ...entry, page: location.pathname });
}

export function recordError(error, source = 'window') {
  const entry = { message: String(error?.message ?? error).slice(0, 200), source, at: new Date().toISOString() };
  emit({ ...snapshot, errors: [...snapshot.errors.slice(-9), entry] });
  beacon({ type: 'error', ...entry });
}

export function startMonitoring() {
  [onCLS, onFCP, onINP, onLCP, onTTFB].forEach((observe) => observe(recordMetric));
  window.addEventListener('error', (e) => recordError(e.error ?? e.message, 'error'));
  window.addEventListener('unhandledrejection', (e) => recordError(e.reason, 'promise'));
}

// API para useSyncExternalStore.
export const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const getSnapshot = () => snapshot;
export function resetMonitoring() {
  emit({ metrics: {}, errors: [] });
}
