// Lógica pura de reservas (sin React): detección de conflictos, asignación de
// mesas, validación y cálculo de demanda. Al ser pura es fácil de probar.

import {
  CLOSE_MIN,
  DEMAND_LEVELS,
  DURATIONS,
  MAX_ADVANCE_DAYS,
  MAX_PARTY,
  MIN_ADVANCE_MIN,
  OPEN_MIN,
  PEAK_WINDOWS,
  SLOT_STEP,
  STATUS,
  TABLES,
  TURNOVER_MIN,
} from '../constants/config.js';
import { addDays, minutesToTime, nowMinutes, parseISODate, timeToMinutes, todayISO } from './dateUtils.js';

const collator = new Intl.Collator('es', { numeric: true });

export const getTable = (id) => TABLES.find((t) => t.id === id);
/** Solo las reservas confirmadas ocupan la mesa (completada o cancelada la liberan). */
export const blocksTable = (r) => r.status === STATUS.CONFIRMED;
export const countsForDay = (r) => r.status !== STATUS.CANCELLED;
export const endMinutes = (r) => timeToMinutes(r.time) + r.duration;
export const isPeakMinute = (m) => PEAK_WINDOWS.some((w) => m >= w.start && m < w.end);
const digits = (s) => String(s ?? '').replace(/\D/g, '');

export const sortByTime = (list) =>
  [...list].sort((a, b) => a.time.localeCompare(b.time) || collator.compare(a.tableId, b.tableId));

export function groupByDate(list) {
  const map = new Map();
  for (const r of list) {
    const bucket = map.get(r.date);
    if (bucket) bucket.push(r);
    else map.set(r.date, [r]);
  }
  return map;
}

/** Dos intervalos chocan si se solapan, contando el margen de rotación de la mesa. */
export function overlaps(aStart, aEnd, bStart, bEnd, buffer = TURNOVER_MIN) {
  return aStart < bEnd + buffer && bStart < aEnd + buffer;
}

export function findConflicts(list, { date, time, duration, tableId, ignoreId }) {
  const start = timeToMinutes(time);
  const end = start + duration;
  return list.filter(
    (r) =>
      r.id !== ignoreId &&
      r.date === date &&
      r.tableId === tableId &&
      blocksTable(r) &&
      overlaps(start, end, timeToMinutes(r.time), endMinutes(r)),
  );
}

/** Mesas libres con capacidad suficiente, de la más ajustada a la más grande. */
export function getAvailableTables(list, { date, time, duration, people, tableId = 'auto', ignoreId }) {
  return TABLES.filter(
    (t) =>
      (tableId === 'auto' || t.id === tableId) &&
      t.capacity >= people &&
      findConflicts(list, { date, time, duration, tableId: t.id, ignoreId }).length === 0,
  ).sort((a, b) => a.capacity - b.capacity || collator.compare(a.id, b.id));
}

export function getAvailableSlots(list, { date, duration, people, tableId = 'auto', now = new Date() }) {
  const today = todayISO(now);
  const nowMin = nowMinutes(now);
  const slots = [];
  for (let m = OPEN_MIN; m + duration <= CLOSE_MIN; m += SLOT_STEP) {
    const time = minutesToTime(m);
    const past = date < today || (date === today && m < nowMin + MIN_ADVANCE_MIN);
    const free = past ? [] : getAvailableTables(list, { date, time, duration, people, tableId });
    slots.push({ time, minutes: m, past, tablesFree: free.length, available: free.length > 0, peak: isPeakMinute(m) });
  }
  return slots;
}

/** Horarios libres más cercanos al pedido (para sugerir alternativas). */
export function suggestAlternatives(list, params, targetTime, limit = 3) {
  const target = timeToMinutes(targetTime);
  return getAvailableSlots(list, params)
    .filter((s) => s.available && s.time !== targetTime)
    .sort((a, b) => Math.abs(a.minutes - target) - Math.abs(b.minutes - target))
    .slice(0, limit)
    .sort((a, b) => a.minutes - b.minutes);
}

/** Primer día (hasta `days` adelante) con al menos un horario libre. */
export function findNextAvailableDate(byDate, { from, duration, people, tableId = 'auto', now = new Date(), days = 21 }) {
  for (let i = 1; i <= days; i += 1) {
    const date = addDays(from, i);
    if (date > addDays(todayISO(now), MAX_ADVANCE_DAYS)) return null;
    const slots = getAvailableSlots(byDate.get(date) ?? [], { date, duration, people, tableId, now });
    if (slots.some((s) => s.available)) return date;
  }
  return null;
}

/**
 * Valida una reserva y resuelve la mesa. Devuelve { valid, errors, tableId }.
 * Es la única puerta de entrada: así formulario y almacén comparten reglas.
 */
export function validateReservation(values, list, { now = new Date(), ignoreId } = {}) {
  const errors = {};
  const people = Number(values.people);
  const duration = Number(values.duration);
  const today = todayISO(now);

  if (String(values.name ?? '').trim().length < 2) errors.name = 'Ingresa el nombre completo.';
  const phone = digits(values.phone);
  if (phone.length < 7 || phone.length > 15) errors.phone = 'Ingresa un teléfono válido (por ejemplo 987 654 321).';
  if (!Number.isInteger(people) || people < 1 || people > MAX_PARTY) {
    errors.people = `Indica entre 1 y ${MAX_PARTY} personas. Para grupos mayores, llámanos.`;
  }
  if (!DURATIONS.includes(duration)) errors.duration = 'Elige una duración válida.';

  if (!values.date) errors.date = 'Elige una fecha.';
  else if (values.date < today) errors.date = 'Esa fecha ya pasó.';
  else if (values.date > addDays(today, MAX_ADVANCE_DAYS)) {
    errors.date = `Solo se reserva con hasta ${MAX_ADVANCE_DAYS} días de anticipación.`;
  }

  let start = null;
  if (!values.time) errors.time = 'Elige un horario.';
  else {
    start = timeToMinutes(values.time);
    if (start < OPEN_MIN || start + duration > CLOSE_MIN) {
      errors.time = `Atendemos de ${minutesToTime(OPEN_MIN)} a ${minutesToTime(CLOSE_MIN)}; la reserva debe terminar antes del cierre.`;
    } else if (values.date === today && start < nowMinutes(now) + MIN_ADVANCE_MIN) {
      errors.time = `Reserva con al menos ${MIN_ADVANCE_MIN} minutos de anticipación.`;
    }
  }

  let tableId = null;
  if (!errors.date && !errors.time && !errors.people && !errors.duration) {
    const params = { date: values.date, time: values.time, duration, people, ignoreId };
    const dayList = list.filter((r) => r.date === values.date);

    if (values.tableId && values.tableId !== 'auto') {
      const table = getTable(values.tableId);
      if (!table) errors.tableId = 'La mesa elegida no existe.';
      else if (table.capacity < people) errors.tableId = `La mesa ${table.id} solo admite ${table.capacity} personas.`;
      else {
        const [clash] = findConflicts(dayList, { ...params, tableId: table.id });
        if (clash) {
          errors.tableId = `La mesa ${table.id} ya está reservada de ${clash.time} a ${minutesToTime(endMinutes(clash))} (${clash.name}).`;
        } else tableId = table.id;
      }
    } else {
      const [best] = getAvailableTables(dayList, params);
      if (best) tableId = best.id;
      else errors.time = `No quedan mesas para ${people} ${people === 1 ? 'persona' : 'personas'} a las ${values.time}.`;
    }

    // Duplicado: el mismo teléfono no puede tener dos reservas que se cruzan el mismo día.
    if (!errors.phone && start !== null) {
      const end = start + duration;
      const dup = dayList.find(
        (r) => r.id !== ignoreId && blocksTable(r) && digits(r.phone) === phone && overlaps(start, end, timeToMinutes(r.time), endMinutes(r), 0),
      );
      if (dup) errors.phone = `Este teléfono ya tiene una reserva a las ${dup.time} ese día (evitamos duplicados).`;
    }
  }

  return { valid: Object.keys(errors).length === 0, errors, tableId };
}

let counter = 0;
export function buildReservation(values, tableId) {
  counter += 1;
  const id = `${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    code: `RSV-${id.slice(-4).toUpperCase()}`,
    name: String(values.name).trim().slice(0, 60),
    phone: String(values.phone).trim().slice(0, 20),
    date: values.date,
    time: values.time,
    duration: Number(values.duration),
    people: Number(values.people),
    tableId,
    notes: String(values.notes ?? '').trim().slice(0, 200),
    status: STATUS.CONFIRMED,
    createdAt: new Date().toISOString(),
    cancelKey: randomKey(),
  };
}

/** Clave secreta que solo conoce quien creó la reserva: permite cancelar la suya sin ser administrador. */
function randomKey() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID().replace(/-/g, '');
  return `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/** Lo que ve cualquier visitante: solo ocupación, sin nombres, teléfonos ni notas. */
export function toPublicView(r) {
  const { id, date, time, duration, people, tableId, status, createdAt } = r;
  return { id, date, time, duration, people, tableId, status, createdAt };
}

/** Lo que ve el administrador: todo menos la clave secreta de cancelación. */
export function toAdminView(r) {
  const { cancelKey: _omit, ...rest } = r;
  return rest;
}

/** Demanda del día: ocupación de mesas dentro de las franjas pico. */
export function getDayLoad(dayList) {
  const active = dayList.filter(countsForDay);
  const covers = active.reduce((sum, r) => sum + r.people, 0);
  let busy = 0;
  for (const r of active) {
    const s = timeToMinutes(r.time);
    const e = s + r.duration;
    for (const w of PEAK_WINDOWS) busy += Math.max(0, Math.min(e, w.end) - Math.max(s, w.start));
  }
  const capacity = TABLES.length * PEAK_WINDOWS.reduce((sum, w) => sum + (w.end - w.start), 0);
  const ratio = busy / capacity;
  const level = Object.keys(DEMAND_LEVELS).find((k) => ratio < DEMAND_LEVELS[k].max) ?? 'full';
  return { count: active.length, covers, ratio, level };
}

/* ---------------------------- Datos de demostración ---------------------------- */

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ['Ana', 'Luis', 'Carmen', 'Jorge', 'Rosa', 'Miguel', 'Lucía', 'Diego', 'Elena', 'Pedro', 'Sofía', 'Andrés', 'Marta', 'Raúl', 'Paula', 'Hugo'];
const LAST = ['Quispe', 'Mamani', 'Torres', 'Huanca', 'Flores', 'Ramos', 'Condori', 'Vargas', 'Rojas', 'Salazar', 'Chávez', 'Paredes', 'Cruz', 'Medina'];
const TIMES = ['12:00', '12:30', '13:00', '13:00', '13:30', '13:30', '14:00', '14:30', '19:30', '19:30', '20:00', '20:00', '20:30', '21:00', '18:30', '19:00'];
const PARTY = [2, 2, 2, 3, 4, 4, 4, 5, 6, 8];
const LENGTH = [90, 90, 90, 120, 60];

/** Reservas de ejemplo sin cruces, repartidas desde hace 2 días hasta dentro de 14. */
export function seedReservations(now = new Date()) {
  const rand = rng(2026);
  const today = todayISO(now);
  const nowMin = nowMinutes(now);
  const out = [];
  const shadow = []; // todas "confirmadas" para respetar la disponibilidad al generar
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  for (let off = -2; off <= 14; off += 1) {
    const date = addDays(today, off);
    const dow = parseISODate(date).getDay();
    const target = dow === 5 || dow === 6 ? 30 : dow === 0 ? 20 : 9 + Math.floor(rand() * 6);
    for (let i = 0; i < target; i += 1) {
      const time = pick(TIMES);
      const duration = pick(LENGTH);
      const people = pick(PARTY);
      if (timeToMinutes(time) + duration > CLOSE_MIN) continue;
      const free = getAvailableTables(shadow, { date, time, duration, people });
      if (!free.length) continue;
      const base = {
        id: `seed-${date}-${i}`,
        code: `RSV-${(1000 + out.length).toString(36).toUpperCase()}`,
        name: `${pick(FIRST)} ${pick(LAST)}`,
        phone: `9${String(Math.floor(rand() * 1e8)).padStart(8, '0')}`,
        date,
        time,
        duration,
        people,
        tableId: free[0].id,
        notes: rand() < 0.12 ? pick(['Celebración de cumpleaños', 'Alergia a frutos secos', 'Silla para bebé', 'Mesa tranquila, por favor']) : '',
        createdAt: new Date(now.getTime() - Math.floor(rand() * 5e8)).toISOString(),
      };
      shadow.push({ ...base, status: STATUS.CONFIRMED });
      let status = STATUS.CONFIRMED;
      if (date < today || (date === today && timeToMinutes(time) + duration <= nowMin)) {
        status = rand() < 0.1 ? STATUS.CANCELLED : STATUS.COMPLETED;
      } else if (rand() < 0.06) status = STATUS.CANCELLED;
      out.push({ ...base, status });
    }
  }
  return out;
}
