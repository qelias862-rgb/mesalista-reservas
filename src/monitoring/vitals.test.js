import { getSnapshot, rate, recordError, recordMetric, resetMonitoring, subscribe } from './vitals';

describe('monitoreo (Web Vitals)', () => {
  beforeEach(() => resetMonitoring());

  it('clasifica según los umbrales de web.dev', () => {
    expect(rate('LCP', 2000)).toBe('good');
    expect(rate('LCP', 3000)).toBe('needs-improvement');
    expect(rate('LCP', 5000)).toBe('poor');
    expect(rate('CLS', 0.05)).toBe('good');
    expect(rate('DESCONOCIDA', 1)).toBe('good');
  });

  it('guarda métricas y notifica a los suscriptores', () => {
    const fn = jest.fn();
    const stop = subscribe(fn);
    recordMetric({ name: 'LCP', value: 1234.6 });
    recordMetric({ name: 'CLS', value: 0.0456 });
    stop();
    expect(fn).toHaveBeenCalledTimes(2);
    expect(getSnapshot().metrics.LCP).toEqual({ name: 'LCP', value: 1235, rating: 'good' });
    expect(getSnapshot().metrics.CLS.rating).toBe('good');
  });

  it('registra errores (máximo 10) y envía un beacon si hay endpoint', () => {
    window.MESALISTA_METRICS_URL = 'http://metrics.test/collect';
    navigator.sendBeacon = jest.fn();
    for (let i = 0; i < 12; i += 1) recordError(new Error(`e${i}`), 'test');
    expect(getSnapshot().errors).toHaveLength(10);
    expect(getSnapshot().errors.at(-1).message).toBe('e11');
    expect(navigator.sendBeacon).toHaveBeenCalledTimes(12);
    window.MESALISTA_METRICS_URL = '';
  });
});
