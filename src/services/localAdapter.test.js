import { createLocalAdapter } from './localAdapter';
import { addDays, todayISO } from '../utils/dateUtils';

const DATE = addDays(todayISO(), 6);
const values = (extra = {}) => ({ name: 'Ana Torres', phone: '987654321', date: DATE, time: '13:00', duration: 90, people: 2, tableId: 'auto', notes: '', ...extra });
const SESSION = 'mesalista:sesion';
const make = () => createLocalAdapter({ latency: 0 });
const makeAdmin = () => {
  window.sessionStorage.setItem(SESSION, '1');
  return createLocalAdapter({ latency: 0 });
};

describe('localAdapter (API simulada)', () => {
  it('list() siembra datos de ejemplo la primera vez y los persiste', async () => {
    const api = makeAdmin();
    const first = await api.list();
    expect(first.length).toBeGreaterThan(0);
    expect(JSON.parse(window.localStorage.getItem('mesalista:reservas:v1'))).toHaveLength(first.length);
  });

  it('create() valida y guarda; rechaza el teléfono duplicado a la misma hora', async () => {
    const api = makeAdmin();
    await api.clear();
    const ok = await api.create(values());
    expect(ok.ok).toBe(true);
    expect(ok.reservation.status).toBe('confirmada');
    const dup = await api.create(values({ name: 'Otra persona' }));
    expect(dup.ok).toBe(false);
    expect(dup.errors.phone).toMatch(/duplicados/);
  });

  it('create() devuelve errores de campo sin guardar nada', async () => {
    const api = makeAdmin();
    await api.clear();
    const res = await api.create(values({ name: '', time: '' }));
    expect(res).toMatchObject({ ok: false, errors: { name: expect.any(String), time: expect.any(String) } });
    expect(await api.list()).toHaveLength(0);
  });

  it('updateStatus() cancela y luego restaura si la mesa sigue libre', async () => {
    const api = makeAdmin();
    await api.clear();
    const { reservation } = await api.create(values());
    expect((await api.updateStatus(reservation.id, 'cancelada')).ok).toBe(true);
    expect((await api.updateStatus(reservation.id, 'confirmada')).ok).toBe(true);
  });

  it('updateStatus() no restaura si otra reserva ocupó la mesa', async () => {
    const api = makeAdmin();
    await api.clear();
    const { reservation } = await api.create(values({ tableId: 'M10', people: 2 }));
    await api.updateStatus(reservation.id, 'cancelada');
    await api.create(values({ name: 'Luis Mamani', phone: '955111222', tableId: 'M10' }));
    const res = await api.updateStatus(reservation.id, 'confirmada');
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/ya fue ocupada por Luis Mamani/);
  });

  it('updateStatus() informa si la reserva no existe', async () => {
    expect((await makeAdmin().updateStatus('nope', 'cancelada')).ok).toBe(false);
  });

  it('subscribe() recibe en tiempo real lo que otra pestaña escribe (BroadcastChannel)', async () => {
    // jsdom no incluye BroadcastChannel: un doble mínimo entrega mensajes a las otras instancias.
    const registry = new Set();
    class FakeChannel {
      constructor() { this.listeners = new Set(); registry.add(this); }
      addEventListener(_t, fn) { this.listeners.add(fn); }
      removeEventListener(_t, fn) { this.listeners.delete(fn); }
      postMessage(data) { registry.forEach((c) => c !== this && c.listeners.forEach((fn) => fn({ data }))); }
    }
    const original = global.BroadcastChannel;
    global.BroadcastChannel = FakeChannel;
    try {
      const tabA = makeAdmin();
      const tabB = makeAdmin();
      await tabA.clear();
      const seen = [];
      const stop = tabA.subscribe((list) => seen.push(list.length), jest.fn());
      await tabB.create(values());
      stop();
      expect(seen).toEqual([1]);
    } finally {
      global.BroadcastChannel = original;
    }
  });

  it('subscribe() responde al evento storage y se puede cancelar', async () => {
    const api = makeAdmin();
    await api.clear();
    const onData = jest.fn();
    const onStatus = jest.fn();
    const stop = api.subscribe(onData, onStatus);
    expect(onStatus).toHaveBeenCalledWith(true);
    window.dispatchEvent(new StorageEvent('storage', { key: 'mesalista:reservas:v1' }));
    expect(onData).toHaveBeenCalledTimes(1);
    stop();
    window.dispatchEvent(new StorageEvent('storage', { key: 'mesalista:reservas:v1' }));
    expect(onData).toHaveBeenCalledTimes(1);
  });

  describe('acceso de administrador', () => {
    it('login() exige usuario y contraseña correctos y recuerda la sesión', async () => {
      const api = make();
      expect(api.isAdmin()).toBe(false);
      expect((await api.login('admin', 'incorrecta')).ok).toBe(false);
      expect((await api.login('otro', 'mesalista2026')).ok).toBe(false);
      expect(api.isAdmin()).toBe(false);
      expect((await api.login(' Admin ', 'mesalista2026')).ok).toBe(true);
      expect(api.isAdmin()).toBe(true);
      await api.logout();
      expect(api.isAdmin()).toBe(false);
    });

    it('sin sesión la lista no trae nombres, teléfonos ni claves; con sesión trae los datos sin la clave', async () => {
      const admin = makeAdmin();
      await admin.clear();
      await admin.create(values());
      await admin.logout();
      const [seenByVisitor] = await make().list();
      for (const field of ['name', 'phone', 'notes', 'code', 'cancelKey']) expect(seenByVisitor).not.toHaveProperty(field);
      await make().login('admin', 'mesalista2026');
      const [seenByAdmin] = await make().list();
      expect(seenByAdmin).toMatchObject({ name: 'Ana Torres', phone: '987654321' });
      expect(seenByAdmin).not.toHaveProperty('cancelKey');
    });

    it('un visitante no puede reiniciar ni borrar, y solo cancela su propia reserva con su clave', async () => {
      const admin = makeAdmin();
      await admin.clear();
      const { reservation } = await admin.create(values());
      await admin.logout();
      const visitor = make();
      expect((await visitor.reset()).ok).toBe(false);
      expect((await visitor.clear()).ok).toBe(false);
      expect((await visitor.updateStatus(reservation.id, 'cancelada')).ok).toBe(false);
      expect((await visitor.updateStatus(reservation.id, 'cancelada', { cancelKey: 'otra' })).ok).toBe(false);
      expect((await visitor.updateStatus(reservation.id, 'completada', { cancelKey: reservation.cancelKey })).ok).toBe(false);
      expect((await visitor.updateStatus(reservation.id, 'cancelada', { cancelKey: reservation.cancelKey })).ok).toBe(true);
    });
  });
});
