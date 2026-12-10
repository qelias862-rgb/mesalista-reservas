/** @jest-environment node */
import { createApp } from './app';
import { addDays, todayISO } from '../src/utils/dateUtils';

const DATE = addDays(todayISO(), 7);
const body = (extra = {}) => ({ name: 'Ana Torres', phone: '987654321', date: DATE, time: '13:00', duration: 90, people: 2, notes: '', ...extra });

const USER = 'jefe';
const PASSWORD = 'secreto-de-prueba';
let app;
let base;
let token;
// Por defecto las pruebas actúan como administrador; las de seguridad usan `anon`.
const post = (path, data, method = 'POST', auth = token) =>
  fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}) }, body: JSON.stringify(data) });
const anon = (path, data, method = 'POST') => post(path, data, method, null);

beforeEach(async () => {
  app = createApp({ heartbeatMs: 1000, adminUser: USER, adminPassword: PASSWORD });
  await new Promise((resolve) => app.server.listen(0, resolve));
  base = `http://127.0.0.1:${app.server.address().port}`;
  token = (await (await anon('/api/login', { username: USER, password: PASSWORD })).json()).token;
  await post('/api/reservations', {}, 'DELETE');
});
afterEach(() => new Promise((resolve) => { app.server.closeAllConnections?.(); app.server.close(resolve); }));

describe('API de reservas', () => {
  it('GET /api/health responde ok', async () => {
    const res = await fetch(base + '/api/health');
    expect(res.status).toBe(200);
    expect((await res.json()).ok).toBe(true);
  });

  it('POST crea una reserva (201) y GET la lista', async () => {
    const res = await post('/api/reservations', body());
    expect(res.status).toBe(201);
    const { reservation } = await res.json();
    expect(reservation.status).toBe('confirmada');
    const list = await (await fetch(base + '/api/reservations', { headers: { Authorization: `Bearer ${token}` } })).json();
    expect(list).toHaveLength(1);
  });

  it('POST rechaza datos inválidos con 422 y no guarda', async () => {
    const res = await post('/api/reservations', body({ name: '', time: '' }));
    expect(res.status).toBe(422);
    expect((await res.json()).errors).toMatchObject({ name: expect.any(String), time: expect.any(String) });
    expect(app.getList()).toHaveLength(0);
  });

  it('el servidor impide cruces: dos reservas a la misma hora usan mesas distintas y las 3 mesas de 2 se agotan', async () => {
    const tables = new Set();
    for (let i = 0; i < 3; i += 1) {
      const res = await post('/api/reservations', body({ name: `Cliente ${i}`, phone: `90000000${i}` }));
      tables.add((await res.json()).reservation.tableId);
    }
    expect(tables.size).toBe(3);
  });

  it('PATCH cambia el estado; 404 si no existe; 409 al restaurar sobre una mesa ocupada', async () => {
    const { reservation } = await (await post('/api/reservations', body({ tableId: 'M10' }))).json();
    expect((await post(`/api/reservations/${reservation.id}`, { status: 'cancelada' }, 'PATCH')).status).toBe(200);
    await post('/api/reservations', body({ name: 'Luis Mamani', phone: '955111222', tableId: 'M10' }));
    const conflict = await post(`/api/reservations/${reservation.id}`, { status: 'confirmada' }, 'PATCH');
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).message).toMatch(/ya fue ocupada/);
    expect((await post('/api/reservations/zzz', { status: 'cancelada' }, 'PATCH')).status).toBe(404);
    expect((await post(`/api/reservations/${reservation.id}`, { status: 'rara' }, 'PATCH')).status).toBe(422);
  });

  it('rutas desconocidas dan 404 y JSON roto da 400', async () => {
    expect((await fetch(base + '/api/nada')).status).toBe(404);
    const bad = await fetch(base + '/api/reservations', { method: 'POST', body: '{no-json' });
    expect(bad.status).toBe(400);
  });

  it('reset restaura los datos de ejemplo', async () => {
    await post('/api/reset', {});
    expect(app.getList().length).toBeGreaterThan(50);
  });

  it('/api/stream envía la lista inicial y avisa en tiempo real de cada cambio', async () => {
    const controller = new AbortController();
    const res = await fetch(`${base}/api/stream?token=${token}`, { signal: controller.signal });
    expect(res.headers.get('content-type')).toMatch(/text\/event-stream/);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const read = async () => decoder.decode((await reader.read()).value);
    expect(await read()).toContain('event: reservations');
    await post('/api/reservations', body());
    const update = await read();
    expect(update).toContain('event: reservations');
    expect(update).toContain('Ana Torres');
    controller.abort();
  });
});

describe('Seguridad del administrador', () => {
  it('login rechaza usuario o contraseña incorrectos (401) y entrega un token con los correctos', async () => {
    const bad = await anon('/api/login', { username: USER, password: 'otra' });
    expect(bad.status).toBe(401);
    expect((await bad.json()).token).toBeUndefined();
    const wrongUser = await anon('/api/login', { username: 'intruso', password: PASSWORD });
    expect(wrongUser.status).toBe(401);
    expect((await wrongUser.json()).message).toBe('Usuario o contraseña incorrectos.');
    const good = await anon('/api/login', { username: USER, password: PASSWORD });
    expect(good.status).toBe(200);
    expect(typeof (await good.json()).token).toBe('string');
  });

  it('bloquea el login tras demasiados intentos fallidos (429)', async () => {
    let last;
    for (let i = 0; i < 6; i += 1) last = await anon('/api/login', { username: USER, password: `mal${i}` });
    expect(last.status).toBe(429);
  });

  it('un visitante sin sesión solo ve la ocupación, sin nombres ni teléfonos', async () => {
    await post('/api/reservations', body());
    const publicList = await (await fetch(base + '/api/reservations')).json();
    expect(publicList).toHaveLength(1);
    expect(publicList[0]).toMatchObject({ date: DATE, time: '13:00', status: 'confirmada' });
    for (const field of ['name', 'phone', 'notes', 'code', 'cancelKey']) expect(publicList[0]).not.toHaveProperty(field);
    const adminList = await (await fetch(base + '/api/reservations', { headers: { Authorization: `Bearer ${token}` } })).json();
    expect(adminList[0]).toMatchObject({ name: 'Ana Torres', phone: '987654321' });
    expect(adminList[0]).not.toHaveProperty('cancelKey');
  });

  it('las acciones de administración exigen sesión (401)', async () => {
    const { reservation } = await (await anon('/api/reservations', body())).json();
    expect((await anon(`/api/reservations/${reservation.id}`, { status: 'completada' }, 'PATCH')).status).toBe(401);
    expect((await anon('/api/reset', {})).status).toBe(401);
    expect((await anon('/api/reservations', {}, 'DELETE')).status).toBe(401);
    expect(app.getList()).toHaveLength(1);
  });

  it('un visitante puede cancelar su propia reserva con su clave, pero no la de otro', async () => {
    const first = (await (await anon('/api/reservations', body())).json()).reservation;
    const second = (await (await anon('/api/reservations', body({ name: 'Luis Mamani', phone: '955111222', time: '20:00' }))).json()).reservation;
    expect(first.cancelKey).toEqual(expect.any(String));
    const wrong = await anon(`/api/reservations/${first.id}`, { status: 'cancelada', cancelKey: second.cancelKey }, 'PATCH');
    expect(wrong.status).toBe(401);
    const own = await anon(`/api/reservations/${first.id}`, { status: 'cancelada', cancelKey: first.cancelKey }, 'PATCH');
    expect(own.status).toBe(200);
    expect(app.getList().find((r) => r.id === first.id).status).toBe('cancelada');
    // con su clave tampoco puede restaurarla ni marcarla como completada
    const restore = await anon(`/api/reservations/${first.id}`, { status: 'confirmada', cancelKey: first.cancelKey }, 'PATCH');
    expect(restore.status).toBe(401);
  });

  it('cerrar sesión invalida el token', async () => {
    await post('/api/logout', {});
    expect((await post('/api/reset', {})).status).toBe(401);
  });

  it('un token vencido deja de servir', async () => {
    const short = createApp({ adminUser: USER, adminPassword: PASSWORD, tokenTtlMs: -1 });
    await new Promise((resolve) => short.server.listen(0, resolve));
    const url = `http://127.0.0.1:${short.server.address().port}`;
    const { token: expired } = await (await fetch(url + '/api/login', { method: 'POST', body: JSON.stringify({ username: USER, password: PASSWORD }) })).json();
    const res = await fetch(url + '/api/reset', { method: 'POST', headers: { Authorization: `Bearer ${expired}` } });
    expect(res.status).toBe(401);
    await new Promise((resolve) => { short.server.closeAllConnections?.(); short.server.close(resolve); });
  });
});
