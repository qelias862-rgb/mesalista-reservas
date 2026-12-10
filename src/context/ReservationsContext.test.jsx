import { act, render, screen, waitFor } from '@testing-library/react';
import { ReservationsProvider, useReservationsContext } from './ReservationsContext';
import { createLocalAdapter } from '../services/localAdapter';

const adminAdapter = () => {
  window.sessionStorage.setItem('mesalista:sesion', '1');
  return createLocalAdapter({ latency: 0 });
};
import { addDays, todayISO } from '../utils/dateUtils';

const DATE = addDays(todayISO(), 5);
const values = (extra = {}) => ({ name: 'Ana Torres', phone: '987654321', date: DATE, time: '13:00', duration: 90, people: 2, tableId: 'auto', notes: '', ...extra });

let ctx;
function Probe() {
  ctx = useReservationsContext();
  return <p data-testid="state">{ctx.phase}:{ctx.reservations.length}</p>;
}
const mount = (api) => render(<ReservationsProvider api={api}><Probe /></ReservationsProvider>);

describe('<ReservationsProvider /> (useReducer + API)', () => {
  it('pasa de loading a ready al cargar desde la API', async () => {
    const api = adminAdapter();
    mount(api);
    expect(screen.getByTestId('state')).toHaveTextContent('loading:0');
    await waitFor(() => expect(screen.getByTestId('state').textContent).toMatch(/^ready:[1-9]/));
  });

  it('muestra error si la API falla y permite reintentar', async () => {
    const api = { ...adminAdapter(), list: jest.fn().mockRejectedValueOnce(new Error('x')) };
    api.list.mockResolvedValue([]);
    mount(api);
    await waitFor(() => expect(ctx.phase).toBe('error'));
    expect(ctx.error).toMatch(/No pudimos conectar/);
    await act(async () => { await ctx.reload(); });
    expect(ctx.phase).toBe('ready');
  });

  it('addReservation: muestra la reserva al instante (pendiente) y la confirma', async () => {
    let release;
    const base = adminAdapter();
    const api = { ...base, create: (v) => new Promise((resolve) => { release = () => resolve(base.create(v)); }) };
    mount(api);
    await waitFor(() => expect(ctx.phase).toBe('ready'));
    await act(async () => { await ctx.clearAll(); });
    let promise;
    act(() => { promise = ctx.addReservation(values()); });
    expect(ctx.reservations).toHaveLength(1);
    expect(ctx.reservations[0].pending).toBe(true);
    await act(async () => { release(); await promise; });
    expect(ctx.reservations).toHaveLength(1);
    expect(ctx.reservations[0].pending).toBeUndefined();
  });

  it('addReservation: valida localmente y devuelve errores sin llamar a la API', async () => {
    const api = adminAdapter();
    const spy = jest.spyOn(api, 'create');
    mount(api);
    await waitFor(() => expect(ctx.phase).toBe('ready'));
    let result;
    await act(async () => { result = await ctx.addReservation(values({ name: '' })); });
    expect(result.ok).toBe(false);
    expect(result.errors.name).toBeDefined();
    expect(spy).not.toHaveBeenCalled();
  });

  it('addReservation: revierte la reserva optimista si la red falla', async () => {
    const api = { ...adminAdapter(), create: jest.fn().mockRejectedValue(new Error('offline')) };
    mount(api);
    await waitFor(() => expect(ctx.phase).toBe('ready'));
    await act(async () => { await ctx.clearAll(); });
    let result;
    await act(async () => { result = await ctx.addReservation(values()); });
    expect(result.ok).toBe(false);
    expect(result.errors.form).toMatch(/conexión/);
    expect(ctx.reservations).toHaveLength(0);
  });

  it('setStatus: cancela al instante y vuelve atrás si la API lo rechaza', async () => {
    const base = adminAdapter();
    const api = { ...base, updateStatus: jest.fn().mockResolvedValue({ ok: false, message: 'La mesa ya fue ocupada.' }) };
    mount(api);
    await waitFor(() => expect(ctx.phase).toBe('ready'));
    const target = ctx.reservations.find((r) => r.status === 'confirmada');
    let result;
    await act(async () => { result = await ctx.cancelReservation(target.id); });
    expect(result).toEqual({ ok: false, message: 'La mesa ya fue ocupada.' });
    expect(ctx.reservations.find((r) => r.id === target.id).status).toBe('confirmada');
  });

  it('cancelar y deshacer funciona de punta a punta', async () => {
    mount(adminAdapter());
    await waitFor(() => expect(ctx.phase).toBe('ready'));
    const target = ctx.reservations.find((r) => r.status === 'confirmada');
    await act(async () => { await ctx.cancelReservation(target.id); });
    expect(ctx.reservations.find((r) => r.id === target.id).status).toBe('cancelada');
    await act(async () => { expect((await ctx.restoreReservation(target.id)).ok).toBe(true); });
    expect(ctx.reservations.find((r) => r.id === target.id).status).toBe('confirmada');
  });

  it('tiempo real: una reserva que llega de otro cliente se sincroniza y se resalta', async () => {
    let push;
    const base = adminAdapter();
    const api = { ...base, subscribe: (onData) => { push = onData; return () => {}; } };
    mount(api);
    await waitFor(() => expect(ctx.phase).toBe('ready'));
    const current = ctx.reservations;
    const remote = { ...current[0], id: 'remota-1', name: 'Cliente remoto' };
    act(() => push([...current, remote]));
    expect(ctx.reservations.map((r) => r.id)).toContain('remota-1');
    expect(ctx.highlight.has('remota-1')).toBe(true);
  });

  it('useReservationsContext falla con un mensaje claro fuera del proveedor', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/ReservationsProvider/);
    spy.mockRestore();
  });

  it('login/logout: sin sesión no hay datos personales y al entrar se recargan con ellos', async () => {
    window.sessionStorage.clear();
    const api = createLocalAdapter({ latency: 0 });
    mount(api);
    await waitFor(() => expect(ctx.phase).toBe('ready'));
    expect(ctx.isAdmin).toBe(false);
    expect(ctx.reservations[0]).not.toHaveProperty('name');
    let result;
    await act(async () => { result = await ctx.login('admin', 'mala'); });
    expect(result.ok).toBe(false);
    expect(ctx.isAdmin).toBe(false);
    await act(async () => { result = await ctx.login('admin', 'mesalista2026'); });
    expect(result.ok).toBe(true);
    await waitFor(() => expect(ctx.reservations[0]).toHaveProperty('name'));
    await act(async () => { await ctx.logout(); });
    expect(ctx.isAdmin).toBe(false);
    await waitFor(() => expect(ctx.reservations[0]).not.toHaveProperty('name'));
  });

  it('un visitante cancela su propia reserva usando la clave que recibió al crearla', async () => {
    window.sessionStorage.clear();
    const admin = createLocalAdapter({ latency: 0 });
    await admin.login('admin', 'mesalista2026');
    await admin.clear();
    await admin.logout();
    mount(createLocalAdapter({ latency: 0 }));
    await waitFor(() => expect(ctx.phase).toBe('ready'));
    let created;
    await act(async () => { created = await ctx.addReservation(values()); });
    expect(created.ok).toBe(true);
    let cancelled;
    await act(async () => { cancelled = await ctx.cancelReservation(created.reservation.id); });
    expect(cancelled.ok).toBe(true);
  });

  it('si la sesión vence, el proveedor vuelve a la pantalla de acceso', async () => {
    let expire;
    const base = createLocalAdapter({ latency: 0 });
    await base.login('admin', 'mesalista2026');
    mount({ ...base, onUnauthorized: (fn) => { expire = fn; return () => {}; } });
    await waitFor(() => expect(ctx.isAdmin).toBe(true));
    act(() => expire());
    expect(ctx.isAdmin).toBe(false);
  });
});
