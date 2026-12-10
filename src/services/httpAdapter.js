// Adaptador HTTP: habla con el servidor de /server (REST + Server-Sent Events).
// Los cambios llegan en tiempo real por el canal /api/stream sin recargar.
// La sesión del administrador es un token temporal guardado en sessionStorage.

import { SESSION_KEY } from '../constants/config.js';

const memoryStore = () => {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
};

export function createHttpAdapter({
  baseUrl,
  fetchImpl = (...a) => globalThis.fetch(...a),
  EventSourceImpl = globalThis.EventSource,
  session = globalThis.sessionStorage ?? memoryStore(),
} = {}) {
  const base = String(baseUrl).replace(/\/$/, '');
  const handlers = new Set();
  const getToken = () => {
    try {
      return session.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  };
  const setToken = (token) => {
    try {
      if (token) session.setItem(SESSION_KEY, token);
      else session.removeItem(SESSION_KEY);
    } catch {
      /* sin almacenamiento de sesión */
    }
  };

  async function call(path, options = {}) {
    const token = getToken();
    const response = await fetchImpl(`${base}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      /* respuesta sin cuerpo */
    }
    // 401 con sesión iniciada = la sesión venció: se cierra y se avisa a la interfaz.
    if (response.status === 401 && token && path !== '/api/login') {
      setToken(null);
      handlers.forEach((fn) => fn());
    }
    // 4xx = rechazo de negocio (errores de validación); 5xx = fallo real.
    if (response.status >= 500) throw new Error(`El servidor respondió ${response.status}`);
    return { status: response.status, data };
  }

  return {
    kind: 'http',

    isAdmin: () => Boolean(getToken()),

    async login(username, password) {
      const { status, data } = await call('/api/login', { method: 'POST', body: { username, password } });
      if (status === 200 && data?.token) {
        setToken(data.token);
        return { ok: true };
      }
      return { ok: false, message: data?.message ?? 'No se pudo iniciar sesión.' };
    },

    async logout() {
      try {
        await call('/api/logout', { method: 'POST' });
      } catch {
        /* igualmente se cierra la sesión local */
      }
      setToken(null);
      return { ok: true };
    },

    /** Avisa cuando el servidor rechaza la sesión (venció). Devuelve la función para cancelar. */
    onUnauthorized(fn) {
      handlers.add(fn);
      return () => handlers.delete(fn);
    },

    async list() {
      const { status, data } = await call('/api/reservations');
      if (status !== 200 || !Array.isArray(data)) throw new Error('Respuesta inesperada del servidor');
      return data;
    },

    async create(values) {
      const { data } = await call('/api/reservations', { method: 'POST', body: values });
      return data ?? { ok: false, errors: { form: 'Respuesta inesperada del servidor.' } };
    },

    async updateStatus(id, status, { cancelKey } = {}) {
      const { data } = await call(`/api/reservations/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status, cancelKey } });
      return data ?? { ok: false, message: 'Respuesta inesperada del servidor.' };
    },

    async reset() {
      const { data } = await call('/api/reset', { method: 'POST' });
      return data;
    },

    async clear() {
      const { data } = await call('/api/reservations', { method: 'DELETE' });
      return data;
    },

    subscribe(onData, onStatus) {
      if (!EventSourceImpl) {
        onStatus?.(false);
        return () => {};
      }
      const token = getToken();
      const source = new EventSourceImpl(`${base}/api/stream${token ? `?token=${encodeURIComponent(token)}` : ''}`);
      source.onopen = () => onStatus?.(true);
      source.onerror = () => onStatus?.(false); // EventSource reintenta solo
      source.addEventListener('reservations', (event) => {
        try {
          const list = JSON.parse(event.data);
          if (Array.isArray(list)) onData(list);
        } catch {
          /* mensaje inválido */
        }
      });
      return () => source.close();
    },
  };
}
