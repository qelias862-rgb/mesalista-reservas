import { initialState, reservationsReducer as reduce } from './reservationsReducer';

const r = (id, extra = {}) => ({ id, name: `Cliente ${id}`, status: 'confirmada', ...extra });

describe('reservationsReducer', () => {
  it('carga: pasa de loading a ready con la lista', () => {
    const loading = reduce(initialState, { type: 'load/start' });
    expect(loading.phase).toBe('loading');
    const ready = reduce(loading, { type: 'load/success', items: [r('a')] });
    expect(ready).toMatchObject({ phase: 'ready', items: [r('a')], error: null });
  });

  it('guarda el mensaje cuando la carga falla', () => {
    expect(reduce(initialState, { type: 'load/error', message: 'sin red' })).toMatchObject({ phase: 'error', error: 'sin red' });
  });

  it('alta optimista: aparece pendiente y se reemplaza por la definitiva', () => {
    const s1 = reduce({ ...initialState, phase: 'ready' }, { type: 'add/optimistic', reservation: r('tmp') });
    expect(s1.items[0]).toMatchObject({ id: 'tmp', pending: true });
    const s2 = reduce(s1, { type: 'add/resolved', tempId: 'tmp', reservation: r('real') });
    expect(s2.items).toEqual([r('real')]);
  });

  it('alta optimista: se revierte si la API rechaza', () => {
    const s1 = reduce({ ...initialState, items: [r('a')] }, { type: 'add/optimistic', reservation: r('tmp') });
    expect(reduce(s1, { type: 'add/rollback', tempId: 'tmp' }).items).toEqual([r('a')]);
  });

  it('add/resolved no duplica si el servidor ya envió la reserva por tiempo real', () => {
    const s = reduce({ ...initialState, items: [r('tmp', { pending: true }), r('real')] }, { type: 'add/resolved', tempId: 'tmp', reservation: r('real') });
    expect(s.items.filter((x) => x.id === 'real')).toHaveLength(1);
    expect(s.items).toHaveLength(1);
  });

  it('cambia el estado de una reserva', () => {
    const s = reduce({ ...initialState, items: [r('a'), r('b')] }, { type: 'status/set', id: 'b', status: 'cancelada' });
    expect(s.items.map((x) => x.status)).toEqual(['confirmada', 'cancelada']);
  });

  it('sync: resalta solo lo nuevo que llega de otro cliente y conserva pendientes', () => {
    const base = { ...initialState, phase: 'ready', items: [r('a'), r('tmp', { pending: true })] };
    const s = reduce(base, { type: 'sync', items: [r('a'), r('b'), r('c')], ignoreIds: ['c'] });
    expect(s.highlight).toEqual(['b']);
    expect(s.items.map((x) => x.id)).toEqual(['a', 'b', 'c', 'tmp']);
  });

  it('highlight/clear vacía el resaltado y no cambia el estado si ya está vacío', () => {
    const withHl = { ...initialState, highlight: ['b'] };
    expect(reduce(withHl, { type: 'highlight/clear' }).highlight).toEqual([]);
    expect(reduce(initialState, { type: 'highlight/clear' })).toBe(initialState);
  });

  it('ignora acciones desconocidas', () => {
    expect(reduce(initialState, { type: 'x' })).toBe(initialState);
  });
});
