// Servidor de la API de reservas (Node puro, sin dependencias).
// - REST: /api/reservations, /api/reset, /api/health, /api/login, /api/logout
// - Tiempo real: /api/stream (Server-Sent Events) avisa a todos los clientes.
// - Seguridad: el panel de administración exige usuario y contraseña (ADMIN_USER y ADMIN_PASSWORD) y un token temporal.
//   Los visitantes solo reciben la ocupación (sin nombres ni teléfonos) y pueden cancelar
//   únicamente su propia reserva con la clave secreta que se les entrega al crearla.
// Reutiliza las mismas reglas de negocio que el frontend (src/utils).

import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { STATUS } from '../src/constants/config.js';
import { buildReservation, findConflicts, seedReservations, toAdminView, toPublicView, validateReservation } from '../src/utils/reservationUtils.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const FAIL_WINDOW_MS = 60 * 1000;

const sha = (value) => crypto.createHash('sha256').update(String(value)).digest();
const sameSecret = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

export function createApp({ file = null, heartbeatMs = 25000, adminUser = 'admin', adminPassword = 'mesalista2026', tokenTtlMs = TOKEN_TTL_MS } = {}) {
  let list = [];
  try {
    if (file && fs.existsSync(file)) list = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    list = [];
  }
  if (!Array.isArray(list) || (list.length === 0 && !(file && fs.existsSync(file)))) list = seedReservations();

  const clients = new Map(); // respuesta SSE -> es administrador
  const tokens = new Map(); // token -> vencimiento
  const fails = new Map(); // ip -> { count, since }

  const persist = () => {
    if (!file) return;
    try {
      fs.writeFileSync(file, JSON.stringify(list));
    } catch {
      /* disco de solo lectura: se mantiene en memoria */
    }
  };
  const view = (admin) => (admin ? list.map(toAdminView) : list.map(toPublicView));
  const eventFor = (admin) => `event: reservations\ndata: ${JSON.stringify(view(admin))}\n\n`;
  const broadcast = () => {
    const payloads = { true: eventFor(true), false: eventFor(false) };
    for (const [res, admin] of clients) res.write(payloads[admin]);
  };
  const commit = (next) => {
    list = next;
    persist();
    broadcast();
  };

  const isValidToken = (token) => {
    if (!token) return false;
    const expires = tokens.get(token);
    if (!expires) return false;
    if (expires < Date.now()) {
      tokens.delete(token);
      return false;
    }
    return true;
  };
  const tokenOf = (req, url) => {
    const header = req.headers.authorization ?? '';
    if (header.startsWith('Bearer ')) return header.slice(7);
    return url.searchParams.get('token') ?? '';
  };

  const send = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...CORS });
    res.end(JSON.stringify(body));
  };

  const readBody = (req) =>
    new Promise((resolve, reject) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
        if (raw.length > 100_000) {
          reject(new Error('Cuerpo demasiado grande'));
          req.destroy();
        }
      });
      req.on('end', () => {
        try {
          resolve(raw ? JSON.parse(raw) : {});
        } catch {
          reject(new Error('JSON inválido'));
        }
      });
      req.on('error', reject);
    });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;
    const token = tokenOf(req, url);
    const admin = isValidToken(token);
    const denied = () => send(res, 401, { ok: false, message: 'Debes iniciar sesión como administrador.' });

    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS);
      return res.end();
    }

    try {
      if (req.method === 'GET' && path === '/api/health') return send(res, 200, { ok: true, reservations: list.length });

      if (req.method === 'POST' && path === '/api/login') {
        const ip = req.socket.remoteAddress ?? 'desconocida';
        const record = fails.get(ip);
        if (record && Date.now() - record.since < FAIL_WINDOW_MS && record.count >= MAX_FAILS) {
          return send(res, 429, { ok: false, message: 'Demasiados intentos. Espera un minuto e inténtalo otra vez.' });
        }
        const { username, password } = await readBody(req);
        // Se comparan ambos datos siempre, para no revelar cuál de los dos falló.
        const userOk = typeof username === 'string' && sameSecret(username.trim().toLowerCase(), String(adminUser).toLowerCase());
        const passOk = typeof password === 'string' && sameSecret(password, adminPassword);
        if (!userOk || !passOk) {
          const fresh = record && Date.now() - record.since < FAIL_WINDOW_MS ? record : { count: 0, since: Date.now() };
          fails.set(ip, { count: fresh.count + 1, since: fresh.since });
          return send(res, 401, { ok: false, message: 'Usuario o contraseña incorrectos.' });
        }
        fails.delete(ip);
        const fresh = crypto.randomBytes(24).toString('hex');
        tokens.set(fresh, Date.now() + tokenTtlMs);
        return send(res, 200, { ok: true, token: fresh });
      }

      if (req.method === 'POST' && path === '/api/logout') {
        tokens.delete(token);
        return send(res, 200, { ok: true });
      }

      if (req.method === 'GET' && path === '/api/reservations') return send(res, 200, view(admin));

      if (req.method === 'GET' && path === '/api/stream') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', ...CORS });
        res.write(eventFor(admin));
        clients.set(res, admin);
        req.on('close', () => clients.delete(res));
        return undefined;
      }

      if (req.method === 'POST' && path === '/api/reservations') {
        const values = await readBody(req);
        const { valid, errors, tableId } = validateReservation(values, list);
        if (!valid) return send(res, 422, { ok: false, errors });
        const reservation = { ...buildReservation(values, tableId), cancelKey: crypto.randomBytes(16).toString('hex') };
        commit([...list, reservation]);
        // Solo quien crea la reserva recibe su clave de cancelación.
        return send(res, 201, { ok: true, reservation });
      }

      const match = path.match(/^\/api\/reservations\/([^/]+)$/);
      if (req.method === 'PATCH' && match) {
        const id = decodeURIComponent(match[1]);
        const { status, cancelKey } = await readBody(req);
        if (!Object.values(STATUS).includes(status)) return send(res, 422, { ok: false, message: 'Estado inválido.' });
        const target = list.find((r) => r.id === id);
        if (!admin) {
          // Un visitante solo puede cancelar su propia reserva, con su clave secreta.
          const ownsIt = typeof cancelKey === 'string' && target?.cancelKey && sameSecret(cancelKey, target.cancelKey);
          if (status !== STATUS.CANCELLED || !ownsIt) return denied();
        }
        if (!target) return send(res, 404, { ok: false, message: 'La reserva ya no existe.' });
        if (status === STATUS.CONFIRMED && target.status !== STATUS.CONFIRMED) {
          const [clash] = findConflicts(list.filter((r) => r.date === target.date), { ...target, ignoreId: id });
          if (clash) return send(res, 409, { ok: false, message: `No se pudo restaurar: la mesa ${target.tableId} ya fue ocupada por ${clash.name}.` });
        }
        const reservation = { ...target, status };
        commit(list.map((r) => (r.id === id ? reservation : r)));
        return send(res, 200, { ok: true, reservation: admin ? toAdminView(reservation) : toPublicView(reservation) });
      }

      if (req.method === 'POST' && path === '/api/reset') {
        if (!admin) return denied();
        commit(seedReservations());
        return send(res, 200, { ok: true });
      }
      if (req.method === 'DELETE' && path === '/api/reservations') {
        if (!admin) return denied();
        commit([]);
        return send(res, 200, { ok: true });
      }

      return send(res, 404, { ok: false, message: 'Ruta no encontrada.' });
    } catch (error) {
      return send(res, 400, { ok: false, message: error.message });
    }
  });

  const beat = setInterval(() => {
    for (const res of clients.keys()) res.write(': ping\n\n');
  }, heartbeatMs);
  beat.unref();

  server.on('close', () => {
    clearInterval(beat);
    for (const res of clients.keys()) res.end();
  });

  return { server, getList: () => list };
}
