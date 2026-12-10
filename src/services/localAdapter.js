// Adaptador "local": simula una API REST asíncrona sobre localStorage y emite
// cambios en tiempo real a otras pestañas con BroadcastChannel (y el evento
// "storage" como respaldo). Es el modo por defecto: no necesita servidor.

import { DEMO_ADMIN_PASSWORD, DEMO_ADMIN_USER, SESSION_KEY, STATUS, STORAGE_KEY } from '../constants/config.js';
import { buildReservation, findConflicts, seedReservations, toAdminView, toPublicView, validateReservation } from '../utils/reservationUtils.js';

const CHANNEL = 'mesalista:reservas';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createLocalAdapter({ latency = 250, storage = globalThis.localStorage, key = STORAGE_KEY, session = globalThis.sessionStorage, user = DEMO_ADMIN_USER, password = DEMO_ADMIN_PASSWORD } = {}) {
  let adminFlag = false; // respaldo si no hay sessionStorage
  const isAdmin = () => {
    try {
      return session?.getItem(SESSION_KEY) === '1' || adminFlag;
    } catch {
      return adminFlag;
    }
  };
  const setAdmin = (value) => {
    adminFlag = value;
    try {
      if (value) session?.setItem(SESSION_KEY, '1');
      else session?.removeItem(SESSION_KEY);
    } catch {
      /* sin almacenamiento de sesión */
    }
  };
  // Mismo contrato que el servidor: el visitante solo ve la ocupación; el administrador ve todo.
  const project = (list) => list.map(isAdmin() ? toAdminView : toPublicView);

  const read = () => {
    try {
      const raw = storage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      /* datos corruptos: se regeneran los de ejemplo */
    }
    const seeded = seedReservations();
    try {
      storage.setItem(key, JSON.stringify(seeded));
    } catch {
      /* sin almacenamiento */
    }
    return seeded;
  };

  let channel = null;
  const getChannel = () => {
    if (!channel && typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(CHANNEL);
    return channel;
  };

  const write = (list) => {
    try {
      storage.setItem(key, JSON.stringify(list));
    } catch {
      /* sin almacenamiento */
    }
    getChannel()?.postMessage({ type: 'changed' });
    return list;
  };

  return {
    kind: 'local',

    isAdmin,

    async login(attemptUser, attemptPassword) {
      await wait(latency);
      if (String(attemptUser ?? '').trim().toLowerCase() !== user.toLowerCase() || attemptPassword !== password) {
        return { ok: false, message: 'Usuario o contraseña incorrectos.' };
      }
      setAdmin(true);
      return { ok: true };
    },

    async logout() {
      setAdmin(false);
      return { ok: true };
    },

    async list() {
      await wait(latency);
      return project(read());
    },

    async create(values) {
      await wait(latency);
      const list = read();
      const { valid, errors, tableId } = validateReservation(values, list);
      if (!valid) return { ok: false, errors };
      const reservation = buildReservation(values, tableId);
      write([...list, reservation]);
      return { ok: true, reservation };
    },

    async updateStatus(id, status, { cancelKey } = {}) {
      await wait(latency);
      const list = read();
      const target = list.find((r) => r.id === id);
      if (!isAdmin()) {
        // Un visitante solo puede cancelar su propia reserva, con su clave secreta.
        const ownsIt = Boolean(cancelKey) && target?.cancelKey === cancelKey;
        if (status !== STATUS.CANCELLED || !ownsIt) return { ok: false, message: 'Debes iniciar sesión como administrador.' };
      }
      if (!target) return { ok: false, message: 'La reserva ya no existe.' };
      // Deshacer una cancelación solo es posible si la mesa sigue libre.
      if (status === STATUS.CONFIRMED && target.status !== STATUS.CONFIRMED) {
        const dayList = list.filter((r) => r.date === target.date);
        const [clash] = findConflicts(dayList, { ...target, ignoreId: id });
        if (clash) return { ok: false, message: `No se pudo restaurar: la mesa ${target.tableId} ya fue ocupada por ${clash.name}.` };
      }
      const reservation = { ...target, status };
      write(list.map((r) => (r.id === id ? reservation : r)));
      return { ok: true, reservation };
    },

    async reset() {
      await wait(latency);
      if (!isAdmin()) return { ok: false, message: 'Debes iniciar sesión como administrador.' };
      write(seedReservations());
      return { ok: true };
    },

    async clear() {
      await wait(latency);
      if (!isAdmin()) return { ok: false, message: 'Debes iniciar sesión como administrador.' };
      write([]);
      return { ok: true };
    },

    /** Escucha cambios hechos por otras pestañas. Devuelve la función para cancelar. */
    subscribe(onData, onStatus) {
      const emit = () => onData(project(read()));
      const ch = getChannel();
      const onMessage = () => emit();
      const onStorage = (e) => {
        if (e.key === key) emit();
      };
      ch?.addEventListener('message', onMessage);
      window.addEventListener('storage', onStorage);
      onStatus?.(true);
      return () => {
        ch?.removeEventListener('message', onMessage);
        window.removeEventListener('storage', onStorage);
      };
    },
  };
}
