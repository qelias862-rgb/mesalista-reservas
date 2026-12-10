import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { STATUS } from '../constants/config';
import useNow from '../hooks/useNow';
import { initialState, reservationsReducer } from '../reducers/reservationsReducer';
import { createAdapter } from '../services';
import { buildReservation, groupByDate, validateReservation } from '../utils/reservationUtils';

const ReservationsContext = createContext(null);
const NETWORK_ERROR = 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo otra vez.';

/**
 * Proveedor central de reservas.
 * - useReducer: estado y transiciones (ver reservationsReducer).
 * - useEffect: carga inicial, suscripción en tiempo real (con limpieza) y apagado del resaltado.
 * - Acciones optimistas: la interfaz responde al instante y se revierte si la API rechaza.
 */
export function ReservationsProvider({ children, api }) {
  const [adapter] = useState(() => api ?? createAdapter());
  const [state, dispatch] = useReducer(reservationsReducer, initialState);
  const [online, setOnline] = useState(true);
  // Sin sesión de administrador solo se ve la ocupación; los adaptadores sin login (pruebas) cuentan como admin.
  const [isAdmin, setIsAdmin] = useState(() => (adapter.isAdmin ? adapter.isAdmin() : true));
  const now = useNow(30000);
  const latest = useRef(state.items);
  const mine = useRef(new Set()); // ids creados aquí: no se resaltan como "nuevos"
  const ownKeys = useRef(new Map()); // id -> clave secreta para cancelar la reserva propia
  latest.current = state.items;

  // Al cambiar de rol los datos cambian (con o sin datos personales): se vacía la vista hasta recargar.
  const changeSession = useCallback((value) => {
    dispatch({ type: 'load/start' });
    setIsAdmin(value);
  }, []);

  const load = useCallback(async () => {
    dispatch({ type: 'load/start' });
    try {
      const items = await adapter.list();
      if (!Array.isArray(items)) throw new Error('Respuesta inválida');
      dispatch({ type: 'load/success', items });
    } catch {
      dispatch({ type: 'load/error', message: NETWORK_ERROR });
    }
  }, [adapter]);

  // Efecto 1: carga inicial y recarga al entrar o salir de la sesión de administrador.
  useEffect(() => {
    load();
  }, [load, isAdmin]);

  // Efecto 2: tiempo real. Otra pestaña o el servidor avisan y la lista se sincroniza.
  // Se vuelve a suscribir al cambiar de sesión: el servidor envía datos distintos a cada rol.
  useEffect(
    () => adapter.subscribe((items) => dispatch({ type: 'sync', items, ignoreIds: [...mine.current] }), setOnline),
    [adapter, isAdmin],
  );

  // Efecto 2b: si el servidor rechaza la sesión (venció), se vuelve a la pantalla de acceso.
  useEffect(() => adapter.onUnauthorized?.(() => changeSession(false)), [adapter, changeSession]);

  // Efecto 3: el resaltado de reservas nuevas dura unos segundos.
  useEffect(() => {
    if (state.highlight.length === 0) return undefined;
    const id = setTimeout(() => dispatch({ type: 'highlight/clear' }), 3500);
    return () => clearTimeout(id);
  }, [state.highlight]);

  const byDate = useMemo(() => groupByDate(state.items), [state.items]);
  const highlight = useMemo(() => new Set(state.highlight), [state.highlight]);

  /** Valida, muestra la reserva al instante y confirma con la API. Devuelve { ok, errors | reservation }. */
  const addReservation = useCallback(
    async (values) => {
      const { valid, errors, tableId } = validateReservation(values, latest.current);
      if (!valid) return { ok: false, errors };
      const provisional = buildReservation(values, tableId);
      dispatch({ type: 'add/optimistic', reservation: provisional });
      try {
        const result = await adapter.create(values);
        if (!result.ok) {
          dispatch({ type: 'add/rollback', tempId: provisional.id });
          return { ok: false, errors: result.errors ?? { form: 'No se pudo guardar la reserva.' } };
        }
        mine.current.add(result.reservation.id);
        if (result.reservation.cancelKey) ownKeys.current.set(result.reservation.id, result.reservation.cancelKey);
        dispatch({ type: 'add/resolved', tempId: provisional.id, reservation: result.reservation });
        return { ok: true, reservation: result.reservation };
      } catch {
        dispatch({ type: 'add/rollback', tempId: provisional.id });
        return { ok: false, errors: { form: NETWORK_ERROR } };
      }
    },
    [adapter],
  );

  /** Cambia el estado al instante; si la API lo rechaza, vuelve al estado anterior. */
  const setStatus = useCallback(
    async (id, status) => {
      const previous = latest.current.find((r) => r.id === id)?.status;
      dispatch({ type: 'status/set', id, status });
      try {
        const result = await adapter.updateStatus(id, status, { cancelKey: ownKeys.current.get(id) });
        if (!result.ok) {
          if (previous) dispatch({ type: 'status/set', id, status: previous });
          return { ok: false, message: result.message ?? 'No se pudo actualizar la reserva.' };
        }
        return { ok: true };
      } catch {
        if (previous) dispatch({ type: 'status/set', id, status: previous });
        return { ok: false, message: NETWORK_ERROR };
      }
    },
    [adapter],
  );

  const cancelReservation = useCallback((id) => setStatus(id, STATUS.CANCELLED), [setStatus]);
  const restoreReservation = useCallback((id) => setStatus(id, STATUS.CONFIRMED), [setStatus]);

  const bulk = useCallback(
    async (method) => {
      try {
        await adapter[method]();
        dispatch({ type: 'load/success', items: await adapter.list() });
        return { ok: true };
      } catch {
        return { ok: false, message: NETWORK_ERROR };
      }
    },
    [adapter],
  );
  const login = useCallback(
    async (username, password) => {
      try {
        const result = await adapter.login(username, password);
        if (result.ok) changeSession(true);
        return result;
      } catch {
        return { ok: false, message: NETWORK_ERROR };
      }
    },
    [adapter, changeSession],
  );
  const logout = useCallback(async () => {
    await adapter.logout?.();
    changeSession(false);
  }, [adapter, changeSession]);

  const resetDemo = useCallback(() => bulk('reset'), [bulk]);
  const clearAll = useCallback(() => bulk('clear'), [bulk]);

  const value = useMemo(
    () => ({
      reservations: state.items,
      byDate,
      now,
      phase: state.phase,
      error: state.error,
      online,
      mode: adapter.kind,
      isAdmin,
      login,
      logout,
      highlight,
      reload: load,
      addReservation,
      setStatus,
      cancelReservation,
      restoreReservation,
      resetDemo,
      clearAll,
    }),
    [state.items, state.phase, state.error, byDate, now, online, adapter.kind, isAdmin, login, logout, highlight, load, addReservation, setStatus, cancelReservation, restoreReservation, resetDemo, clearAll],
  );

  return <ReservationsContext.Provider value={value}>{children}</ReservationsContext.Provider>;
}

ReservationsProvider.propTypes = {
  children: PropTypes.node.isRequired,
  api: PropTypes.shape({
    kind: PropTypes.string,
    isAdmin: PropTypes.func,
    login: PropTypes.func,
    logout: PropTypes.func,
    onUnauthorized: PropTypes.func,
    list: PropTypes.func,
    create: PropTypes.func,
    updateStatus: PropTypes.func,
    reset: PropTypes.func,
    clear: PropTypes.func,
    subscribe: PropTypes.func,
  }),
};

export function useReservationsContext() {
  const ctx = useContext(ReservationsContext);
  if (!ctx) throw new Error('useReservationsContext debe usarse dentro de <ReservationsProvider>');
  return ctx;
}
