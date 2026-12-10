// Configuración central del restaurante. Cambiar aquí ajusta toda la app.

export const STORAGE_KEY = 'mesalista:reservas:v1';
export const ROLE_KEY = 'mesalista:rol';
export const SESSION_KEY = 'mesalista:sesion';
// Contraseña de DEMOSTRACIÓN del modo local (no es seguridad real: los datos viven en el navegador).
// Con el servidor, el usuario y la contraseña reales se definen con las variables de entorno ADMIN_USER y ADMIN_PASSWORD.
export const DEMO_ADMIN_USER = 'admin';
export const DEMO_ADMIN_PASSWORD = 'mesalista2026';

export const RESTAURANT = { name: 'Sabor Andino', tagline: 'Cocina peruana de autor' };

// Horario de atención (en minutos desde 00:00)
export const OPEN_MIN = 12 * 60;
export const CLOSE_MIN = 23 * 60;
export const SLOT_STEP = 30;

export const DEFAULT_DURATION = 90;
export const DURATIONS = [60, 90, 120, 150];
export const TURNOVER_MIN = 15; // limpieza/rotación entre reservas de una misma mesa
export const MIN_ADVANCE_MIN = 30; // anticipación mínima para reservar hoy
export const MAX_PARTY = 10;
export const MAX_ADVANCE_DAYS = 90;

// Franjas de alta demanda
export const PEAK_WINDOWS = [
  { label: 'Almuerzo', start: 13 * 60, end: 15 * 60 },
  { label: 'Cena', start: 19 * 60 + 30, end: 22 * 60 },
];

export const TABLES = [
  { id: 'M1', zone: 'Salón', capacity: 2 },
  { id: 'M2', zone: 'Salón', capacity: 2 },
  { id: 'M3', zone: 'Salón', capacity: 2 },
  { id: 'M4', zone: 'Salón', capacity: 4 },
  { id: 'M5', zone: 'Salón', capacity: 4 },
  { id: 'M6', zone: 'Salón', capacity: 4 },
  { id: 'M7', zone: 'Terraza', capacity: 4 },
  { id: 'M8', zone: 'Terraza', capacity: 6 },
  { id: 'M9', zone: 'Salón', capacity: 6 },
  { id: 'M10', zone: 'Salón', capacity: 10 },
];

export const STATUS = {
  CONFIRMED: 'confirmada',
  COMPLETED: 'completada',
  CANCELLED: 'cancelada',
};

export const STATUS_LABELS = {
  [STATUS.CONFIRMED]: 'Confirmada',
  [STATUS.COMPLETED]: 'Completada',
  [STATUS.CANCELLED]: 'Cancelada',
};

// Nivel de demanda según % de ocupación de mesas en horas pico
export const DEMAND_LEVELS = {
  low: { label: 'Disponible', max: 0.3 },
  medium: { label: 'Movido', max: 0.5 },
  high: { label: 'Alta demanda', max: 0.75 },
  full: { label: 'Casi lleno', max: Infinity },
};
