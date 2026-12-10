import { useSyncExternalStore } from 'react';
import { getSnapshot, resetMonitoring, subscribe } from '../monitoring/vitals';

const ORDER = ['LCP', 'INP', 'CLS', 'FCP', 'TTFB'];
const RATING = { good: 'Bueno', 'needs-improvement': 'Mejorable', poor: 'Deficiente' };

/** Panel de monitoreo: Core Web Vitals de esta sesión y errores capturados. */
export default function PerformancePanel() {
  const { metrics, errors } = useSyncExternalStore(subscribe, getSnapshot);
  return (
    <details className="card card--quiet perf">
      <summary>Rendimiento y errores (monitoreo)</summary>
      <p className="muted">Mediciones reales de esta sesión (Core Web Vitals). Algunas, como INP o CLS, aparecen tras interactuar o al salir de la página.</p>
      <ul className="perf__grid">
        {ORDER.map((name) => {
          const m = metrics[name];
          return (
            <li key={name} className={`perf__item perf__item--${m?.rating ?? 'none'}`}>
              <strong>{name}</strong>
              <span>{m ? `${m.value}${name === 'CLS' ? '' : ' ms'}` : 'sin datos'}</span>
              <small>{m ? RATING[m.rating] : '—'}</small>
            </li>
          );
        })}
      </ul>
      <p className="muted">{errors.length === 0 ? 'Sin errores registrados en esta sesión.' : `${errors.length} error(es) registrado(s). Último: ${errors[errors.length - 1].message}`}</p>
      <button type="button" className="btn btn--ghost btn--sm" onClick={resetMonitoring}>Limpiar mediciones</button>
    </details>
  );
}
