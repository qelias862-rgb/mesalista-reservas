import { createHttpAdapter } from './httpAdapter.js';
import { createLocalAdapter } from './localAdapter.js';

/**
 * Elige el adaptador según la configuración de ejecución (public/config.js):
 * con window.MESALISTA_API usa el servidor; sin ella, el modo local.
 */
export function createAdapter() {
  const url = typeof window !== 'undefined' ? window.MESALISTA_API : '';
  return url ? createHttpAdapter({ baseUrl: url }) : createLocalAdapter();
}
