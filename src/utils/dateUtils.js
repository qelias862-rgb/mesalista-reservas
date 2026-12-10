// Utilidades de fecha/hora. Las fechas viajan como texto ISO local "YYYY-MM-DD"
// y las horas como "HH:MM" para evitar problemas de zona horaria.

const pad = (n) => String(n).padStart(2, '0');

export const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseISODate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const todayISO = (now = new Date()) => toISODate(now);

export const addDays = (iso, n) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
};

export const timeToMinutes = (t) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

export const minutesToTime = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

export const nowMinutes = (now = new Date()) => now.getHours() * 60 + now.getMinutes();

/** Matriz de 6 semanas (lunes primero) para pintar un mes. */
export function getMonthMatrix(year, month) {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(year, month, 1 - offset + i);
    cells.push({ iso: toISODate(d), day: d.getDate(), inMonth: d.getMonth() === month });
  }
  return cells;
}

const longFmt = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
const monthFmt = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' });
const shortFmt = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short' });

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const formatLongDate = (iso) => capitalize(longFmt.format(parseISODate(iso)));
export const formatShortDate = (iso) => capitalize(shortFmt.format(parseISODate(iso)).replace('.', ''));
export const formatMonthYear = (year, month) => capitalize(monthFmt.format(new Date(year, month, 1)));
export const formatLabelDate = (iso) => longFmt.format(parseISODate(iso));

export function formatDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
