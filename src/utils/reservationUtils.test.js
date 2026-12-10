import {
  blocksTable,
  buildReservation,
  findConflicts,
  findNextAvailableDate,
  getAvailableSlots,
  getAvailableTables,
  getDayLoad,
  groupByDate,
  overlaps,
  seedReservations,
  suggestAlternatives,
  validateReservation,
} from './reservationUtils';
import { addDays, todayISO } from './dateUtils.js';

const NOW = new Date(2026, 11, 9, 10, 0); // 9 dic 2026, 10:00
const DATE = addDays(todayISO(NOW), 5);

const make = (over = {}) => ({
  id: over.id ?? Math.random().toString(36).slice(2),
  name: 'Cliente',
  phone: '987654321',
  date: DATE,
  time: '20:00',
  duration: 90,
  people: 2,
  tableId: 'M1',
  status: 'confirmada',
  ...over,
});

const form = (over = {}) => ({ name: 'Ana Torres', phone: '911222333', date: DATE, time: '20:00', duration: 90, people: 2, tableId: 'auto', notes: '', ...over });

describe('overlaps', () => {
  it('detecta cruce y respeta el margen de rotación', () => {
    expect(overlaps(1200, 1290, 1250, 1340)).toBe(true);
    expect(overlaps(1200, 1290, 1290, 1380)).toBe(true); // empieza justo al terminar: falta el margen
    expect(overlaps(1200, 1290, 1305, 1395)).toBe(false); // 15 min de margen
  });
});

describe('findConflicts / disponibilidad', () => {
  it('no permite reservar la misma mesa dos veces a la misma hora', () => {
    const list = [make()];
    expect(findConflicts(list, { date: DATE, time: '20:30', duration: 90, tableId: 'M1' })).toHaveLength(1);
    expect(findConflicts(list, { date: DATE, time: '20:30', duration: 90, tableId: 'M2' })).toHaveLength(0);
    expect(findConflicts(list, { date: DATE, time: '22:00', duration: 60, tableId: 'M1' })).toHaveLength(0);
  });

  it('una reserva cancelada o completada libera la mesa', () => {
    expect(blocksTable(make({ status: 'cancelada' }))).toBe(false);
    expect(findConflicts([make({ status: 'cancelada' })], { date: DATE, time: '20:00', duration: 90, tableId: 'M1' })).toHaveLength(0);
    expect(findConflicts([make({ status: 'completada' })], { date: DATE, time: '20:00', duration: 90, tableId: 'M1' })).toHaveLength(0);
  });

  it('asigna la mesa más ajustada al tamaño del grupo', () => {
    const [best] = getAvailableTables([], { date: DATE, time: '20:00', duration: 90, people: 3 });
    expect(best.capacity).toBe(4);
    const [pair] = getAvailableTables([], { date: DATE, time: '20:00', duration: 90, people: 2 });
    expect(pair.capacity).toBe(2);
  });

  it('pasa a la siguiente mesa cuando la ajustada está ocupada', () => {
    const list = [make({ tableId: 'M4', people: 4 })];
    const [best] = getAvailableTables(list, { date: DATE, time: '20:00', duration: 90, people: 3 });
    expect(best.id).toBe('M5');
  });
});

describe('getAvailableSlots', () => {
  it('marca "lleno" cuando todas las mesas aptas están ocupadas', () => {
    const big = Array.from({ length: 10 }, (_, i) => make({ tableId: `M${i + 1}` }));
    const slots = getAvailableSlots(big, { date: DATE, duration: 90, people: 2, now: NOW });
    expect(slots.find((s) => s.time === '20:00').available).toBe(false);
    expect(slots.find((s) => s.time === '13:00').available).toBe(true);
  });

  it('no ofrece horas pasadas el mismo día', () => {
    const lunch = new Date(2026, 11, 9, 13, 0);
    const slots = getAvailableSlots([], { date: todayISO(lunch), duration: 90, people: 2, now: lunch });
    expect(slots.find((s) => s.time === '13:00').past).toBe(true); // falta anticipación mínima
    expect(slots.find((s) => s.time === '13:30').available).toBe(true); // 13:00 + 30 min
    expect(slots.find((s) => s.time === '12:00').past).toBe(true);
  });

  it('no ofrece reservas que terminen después del cierre', () => {
    const slots = getAvailableSlots([], { date: DATE, duration: 150, people: 2, now: NOW });
    expect(slots.at(-1).time).toBe('20:30'); // 20:30 + 2 h 30 = 23:00
  });

  it('sugiere los horarios libres más cercanos', () => {
    const list = Array.from({ length: 10 }, (_, i) => make({ tableId: `M${i + 1}`, time: '20:00' }));
    const alt = suggestAlternatives(list, { date: DATE, duration: 90, people: 2, now: NOW }, '20:00', 2);
    expect(alt).toHaveLength(2);
    expect(alt.every((s) => s.available && s.time !== '20:00')).toBe(true);
  });
});

describe('validateReservation', () => {
  it('acepta una reserva válida y asigna mesa', () => {
    const res = validateReservation(form(), [], { now: NOW });
    expect(res.valid).toBe(true);
    expect(res.tableId).toBe('M1');
  });

  it('devuelve errores por campo', () => {
    const res = validateReservation(form({ name: '', phone: '12', people: 0, time: '' }), [], { now: NOW });
    expect(res.valid).toBe(false);
    expect(Object.keys(res.errors)).toEqual(expect.arrayContaining(['name', 'phone', 'people', 'time']));
  });

  it('rechaza fechas pasadas y horas fuera de servicio', () => {
    expect(validateReservation(form({ date: addDays(todayISO(NOW), -1) }), [], { now: NOW }).errors.date).toBeTruthy();
    expect(validateReservation(form({ time: '11:30' }), [], { now: NOW }).errors.time).toBeTruthy();
    expect(validateReservation(form({ time: '22:00', duration: 90 }), [], { now: NOW }).errors.time).toBeTruthy();
  });

  it('exige 30 min de anticipación para reservar hoy', () => {
    const lunch = new Date(2026, 11, 9, 13, 0);
    const res = validateReservation(form({ date: todayISO(lunch), time: '13:00' }), [], { now: lunch });
    expect(res.errors.time).toMatch(/anticipación/);
  });

  it('rechaza una mesa manual ocupada y una mesa muy pequeña', () => {
    const list = [make({ tableId: 'M4', people: 4 })];
    expect(validateReservation(form({ tableId: 'M4', people: 3 }), list, { now: NOW }).errors.tableId).toMatch(/ya está reservada/);
    expect(validateReservation(form({ tableId: 'M1', people: 4 }), [], { now: NOW }).errors.tableId).toMatch(/solo admite 2/);
  });

  it('avisa si no quedan mesas', () => {
    const list = Array.from({ length: 10 }, (_, i) => make({ tableId: `M${i + 1}` }));
    expect(validateReservation(form(), list, { now: NOW }).errors.time).toMatch(/No quedan mesas/);
  });

  it('detecta duplicados del mismo teléfono con horarios cruzados', () => {
    const list = [make({ phone: '911 222 333', tableId: 'M2' })];
    const res = validateReservation(form({ time: '20:30' }), list, { now: NOW });
    expect(res.errors.phone).toMatch(/duplicados/);
    const other = validateReservation(form({ time: '22:00', duration: 60 }), list, { now: NOW });
    expect(other.errors.phone).toBeUndefined();
  });

  it('puede editar una reserva sin chocar consigo misma (ignoreId)', () => {
    const existing = make({ id: 'a', phone: '911222333', tableId: 'M1' });
    const res = validateReservation(form({ tableId: 'M1' }), [existing], { now: NOW, ignoreId: 'a' });
    expect(res.valid).toBe(true);
  });
});

describe('buildReservation, demanda y datos de ejemplo', () => {
  it('construye una reserva confirmada con código', () => {
    const r = buildReservation(form(), 'M1');
    expect(r.status).toBe('confirmada');
    expect(r.code).toMatch(/^RSV-[A-Z0-9]{4}$/);
  });

  it('calcula la demanda por ocupación en horas pico', () => {
    expect(getDayLoad([]).level).toBe('low');
    const dinner = Array.from({ length: 10 }, (_, i) => make({ id: `d${i}`, tableId: `M${i + 1}`, time: '20:00', duration: 120 }));
    expect(getDayLoad(dinner).level).toBe('medium'); // solo la cena llena
    const lunch = Array.from({ length: 10 }, (_, i) => make({ id: `l${i}`, tableId: `M${i + 1}`, time: '13:00', duration: 120 }));
    expect(getDayLoad([...dinner, ...lunch]).level).toBe('full');
  });

  it('los datos de ejemplo no tienen cruces de mesa', () => {
    const seed = seedReservations(NOW);
    expect(seed.length).toBeGreaterThan(100);
    for (const [, day] of groupByDate(seed)) {
      const active = day.filter((r) => r.status !== 'cancelada');
      for (const r of active) {
        const clash = findConflicts(active, { date: r.date, time: r.time, duration: r.duration, tableId: r.tableId, ignoreId: r.id });
        expect(clash).toHaveLength(0);
      }
    }
  });

  it('encuentra el primer día con lugar cuando uno está lleno', () => {
    const full = Array.from({ length: 10 }, (_, i) => make({ tableId: `M${i + 1}`, time: '12:00', duration: 150 })).concat(
      Array.from({ length: 10 }, (_, i) => make({ id: `x${i}`, tableId: `M${i + 1}`, time: '14:45', duration: 150 })),
      Array.from({ length: 10 }, (_, i) => make({ id: `y${i}`, tableId: `M${i + 1}`, time: '17:30', duration: 150 })),
      Array.from({ length: 10 }, (_, i) => make({ id: `z${i}`, tableId: `M${i + 1}`, time: '20:15', duration: 150 })),
    );
    const next = findNextAvailableDate(groupByDate(full), { from: DATE, duration: 90, people: 2, now: NOW });
    expect(next).toBe(addDays(DATE, 1));
  });
});
