import { createHttpAdapter } from './httpAdapter';

const json = (status, body) => Promise.resolve({ status, json: () => Promise.resolve(body) });

describe('httpAdapter', () => {
  it('list() hace GET y devuelve el arreglo', async () => {
    const fetchImpl = jest.fn(() => json(200, [{ id: 'a' }]));
    const api = createHttpAdapter({ baseUrl: 'http://x/', fetchImpl });
    expect(await api.list()).toEqual([{ id: 'a' }]);
    expect(fetchImpl).toHaveBeenCalledWith('http://x/api/reservations', expect.any(Object));
  });

  it('list() lanza error si el servidor falla (5xx) o la respuesta es inválida', async () => {
    await expect(createHttpAdapter({ baseUrl: 'http://x', fetchImpl: () => json(503, {}) }).list()).rejects.toThrow();
    await expect(createHttpAdapter({ baseUrl: 'http://x', fetchImpl: () => json(200, { no: 'lista' }) }).list()).rejects.toThrow();
  });

  it('create() envía el cuerpo y devuelve errores de validación (422) sin lanzar', async () => {
    const fetchImpl = jest.fn(() => json(422, { ok: false, errors: { name: 'Ingresa el nombre completo.' } }));
    const api = createHttpAdapter({ baseUrl: 'http://x', fetchImpl });
    const res = await api.create({ name: '' });
    expect(res.errors.name).toBeDefined();
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({ name: '' });
    expect(fetchImpl.mock.calls[0][1].method).toBe('POST');
  });

  it('updateStatus() usa PATCH con el id codificado', async () => {
    const fetchImpl = jest.fn(() => json(200, { ok: true }));
    await createHttpAdapter({ baseUrl: 'http://x', fetchImpl }).updateStatus('a b', 'cancelada');
    expect(fetchImpl.mock.calls[0][0]).toBe('http://x/api/reservations/a%20b');
    expect(fetchImpl.mock.calls[0][1].method).toBe('PATCH');
  });

  it('subscribe() abre SSE, entrega listas, reporta conexión y se cierra', () => {
    const listeners = {};
    const source = { addEventListener: (n, fn) => { listeners[n] = fn; }, close: jest.fn() };
    const EventSourceImpl = jest.fn(() => source);
    const api = createHttpAdapter({ baseUrl: 'http://x', EventSourceImpl });
    const onData = jest.fn();
    const onStatus = jest.fn();
    const stop = api.subscribe(onData, onStatus);
    expect(EventSourceImpl).toHaveBeenCalledWith('http://x/api/stream');
    source.onopen();
    source.onerror();
    listeners.reservations({ data: JSON.stringify([{ id: 'z' }]) });
    listeners.reservations({ data: 'no es json' });
    expect(onStatus.mock.calls.map((c) => c[0])).toEqual([true, false]);
    expect(onData).toHaveBeenCalledTimes(1);
    stop();
    expect(source.close).toHaveBeenCalled();
  });

  it('subscribe() sin EventSource avisa que no hay conexión en vivo', () => {
    const onStatus = jest.fn();
    createHttpAdapter({ baseUrl: 'http://x', EventSourceImpl: undefined }).subscribe(jest.fn(), onStatus);
    expect(onStatus).toHaveBeenCalledWith(false);
  });

  describe('sesión de administrador', () => {
    const memory = () => {
      const data = new Map();
      return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
    };

    it('login() guarda el token y lo envía como Bearer en las siguientes llamadas', async () => {
      const fetchImpl = jest.fn((url) => (url.endsWith('/api/login') ? json(200, { ok: true, token: 'abc' }) : json(200, [])));
      const api = createHttpAdapter({ baseUrl: 'http://x', fetchImpl, session: memory() });
      expect(api.isAdmin()).toBe(false);
      expect(await api.login('admin', 'clave')).toEqual({ ok: true });
      expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({ username: 'admin', password: 'clave' });
      expect(api.isAdmin()).toBe(true);
      await api.list();
      expect(fetchImpl.mock.calls[1][1].headers.Authorization).toBe('Bearer abc');
    });

    it('login() con datos incorrectos devuelve el mensaje y no inicia sesión', async () => {
      const api = createHttpAdapter({ baseUrl: 'http://x', fetchImpl: () => json(401, { ok: false, message: 'Usuario o contraseña incorrectos.' }), session: memory() });
      expect(await api.login('admin', 'mala')).toEqual({ ok: false, message: 'Usuario o contraseña incorrectos.' });
      expect(api.isAdmin()).toBe(false);
    });

    it('logout() borra el token aunque el servidor no responda', async () => {
      const session = memory();
      session.setItem('mesalista:sesion', 'abc');
      const api = createHttpAdapter({ baseUrl: 'http://x', fetchImpl: () => Promise.reject(new Error('sin red')), session });
      await api.logout();
      expect(api.isAdmin()).toBe(false);
    });

    it('un 401 con sesión iniciada la cierra y avisa a la interfaz', async () => {
      const session = memory();
      session.setItem('mesalista:sesion', 'vencido');
      const api = createHttpAdapter({ baseUrl: 'http://x', fetchImpl: () => json(401, { ok: false }), session });
      const onExpired = jest.fn();
      api.onUnauthorized(onExpired);
      await api.reset();
      expect(onExpired).toHaveBeenCalledTimes(1);
      expect(api.isAdmin()).toBe(false);
    });

    it('subscribe() pasa el token en la dirección del canal en vivo y updateStatus() envía la clave propia', async () => {
      const session = memory();
      session.setItem('mesalista:sesion', 't k');
      const urls = [];
      class FakeSource { constructor(url) { urls.push(url); } addEventListener() {} close() {} }
      const fetchImpl = jest.fn(() => json(200, { ok: true }));
      const api = createHttpAdapter({ baseUrl: 'http://x', fetchImpl, EventSourceImpl: FakeSource, session });
      api.subscribe(jest.fn(), jest.fn());
      expect(urls[0]).toBe('http://x/api/stream?token=t%20k');
      await api.updateStatus('id1', 'cancelada', { cancelKey: 'k1' });
      expect(JSON.parse(fetchImpl.mock.calls[0][1].body)).toEqual({ status: 'cancelada', cancelKey: 'k1' });
    });
  });
});
