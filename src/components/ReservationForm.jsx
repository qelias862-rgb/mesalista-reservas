import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Button from './ui/Button';
import Field from './ui/Field';
import NumberStepper from './ui/NumberStepper';
import TimeSlotPicker from './TimeSlotPicker';
import AvailabilityHint from './AvailabilityHint';
import { useReservationsContext } from '../context/ReservationsContext';
import { DEFAULT_DURATION, DURATIONS, MAX_ADVANCE_DAYS, MAX_PARTY, TABLES } from '../constants/config';
import { addDays, formatDuration, todayISO } from '../utils/dateUtils';
import { findNextAvailableDate, getAvailableSlots, getAvailableTables } from '../utils/reservationUtils';

const EMPTY = [];

/**
 * Formulario de reserva reutilizable (modo "cliente" o "admin").
 * - useState: valores, errores y avisos.
 * - useEffect: sincroniza la fecha con el calendario y retira la hora elegida si
 *   deja de estar libre (por otro cambio de personas, de duración o de otra pestaña).
 */
export default function ReservationForm({ mode, initialValues, date: dateProp, onDateChange, onSubmit, onCancel, submitLabel = 'Confirmar reserva' }) {
  const isAdmin = mode === 'admin';
  const { byDate, now } = useReservationsContext();
  const formRef = useRef(null);

  const [values, setValues] = useState(() => ({
    date: todayISO(),
    people: 2,
    duration: DEFAULT_DURATION,
    tableId: 'auto',
    time: '',
    name: '',
    phone: '',
    notes: '',
    ...initialValues,
  }));
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const today = todayISO(now);
  const dayList = byDate.get(values.date) ?? EMPTY;
  const tablePref = isAdmin ? values.tableId : 'auto';

  // Calendario -> formulario
  useEffect(() => {
    if (!dateProp) return;
    setValues((v) => (v.date === dateProp ? v : { ...v, date: dateProp, time: '' }));
  }, [dateProp]);

  const slots = useMemo(
    () => getAvailableSlots(dayList, { date: values.date, duration: values.duration, people: values.people, tableId: tablePref, now }),
    [dayList, values.date, values.duration, values.people, tablePref, now],
  );

  // Conflicto en tiempo real: si la hora elegida deja de estar libre, se retira y se avisa.
  useEffect(() => {
    if (!values.time) return;
    const slot = slots.find((s) => s.time === values.time);
    if (!slot || !slot.available) {
      setNotice(`Las ${values.time} ya no están disponibles con estos datos. Elige otro horario.`);
      setValues((v) => ({ ...v, time: '' }));
    }
  }, [slots, values.time]);

  // Tras un envío fallido, el foco va al primer campo con error.
  useEffect(() => {
    if (attempt === 0) return;
    formRef.current?.querySelector('[aria-invalid="true"], .form__error')?.focus();
  }, [attempt]);

  const assigned = useMemo(
    () => (values.time ? getAvailableTables(dayList, { date: values.date, time: values.time, duration: values.duration, people: values.people, tableId: tablePref })[0] ?? null : null),
    [dayList, values.date, values.time, values.duration, values.people, tablePref],
  );
  const freeIds = useMemo(
    () => new Set(values.time ? getAvailableTables(dayList, { date: values.date, time: values.time, duration: values.duration, people: 1 }).map((t) => t.id) : TABLES.map((t) => t.id)),
    [dayList, values.date, values.time, values.duration],
  );
  const dayFull = slots.length > 0 && slots.every((s) => !s.available) && values.date >= today;
  const nextDate = useMemo(
    () => (dayFull ? findNextAvailableDate(byDate, { from: values.date, duration: values.duration, people: values.people, tableId: tablePref, now }) : null),
    [dayFull, byDate, values.date, values.duration, values.people, tablePref, now],
  );

  const setField = useCallback(
    (field, value) => {
      setValues((v) => ({ ...v, [field]: value, ...(field === 'date' ? { time: '' } : {}) }));
      setErrors((e) => {
        if (!e[field]) return e;
        const { [field]: _removed, ...rest } = e;
        return rest;
      });
      setNotice('');
      if (field === 'date' && onDateChange) onDateChange(value);
    },
    [onDateChange],
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const result = await onSubmit(values);
      if (!result.ok) {
        setErrors(result.errors);
        setAttempt((n) => n + 1);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const goToDate = (iso) => setField('date', iso);

  return (
    <form ref={formRef} className="form" onSubmit={handleSubmit} noValidate>
      <div className="form__grid">
        <Field label="Fecha" required error={errors.date}>
          {(p) => (
            <input {...p} type="date" className="input" value={values.date} min={today} max={addDays(today, MAX_ADVANCE_DAYS)} onChange={(e) => e.target.value && setField('date', e.target.value)} />
          )}
        </Field>

        <Field label="Personas" required error={errors.people}>
          {(p) => <NumberStepper {...p} value={values.people} min={1} max={MAX_PARTY} onChange={(n) => setField('people', n)} />}
        </Field>

        <Field label="Duración estimada" error={errors.duration} hint="Incluye el tiempo de sobremesa.">
          {(p) => (
            <select {...p} className="input" value={values.duration} onChange={(e) => setField('duration', Number(e.target.value))}>
              {DURATIONS.map((d) => (
                <option key={d} value={d}>{formatDuration(d)}</option>
              ))}
            </select>
          )}
        </Field>

        {isAdmin && (
          <Field label="Mesa" error={errors.tableId} hint="Automática elige la mesa más ajustada al grupo.">
            {(p) => (
              <select {...p} className="input" value={values.tableId} onChange={(e) => setField('tableId', e.target.value)}>
                <option value="auto">Automática (recomendado)</option>
                {TABLES.map((t) => (
                  <option key={t.id} value={t.id} disabled={t.capacity < values.people}>
                    {t.id} · {t.zone} · {t.capacity} pers.{values.time && !freeIds.has(t.id) ? ' (ocupada)' : ''}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
      </div>

      <TimeSlotPicker slots={slots} value={values.time} onChange={(t) => setField('time', t)} error={errors.time} />
      <AvailabilityHint time={values.time} assigned={assigned} notice={notice} dayFull={dayFull} nextDate={nextDate} onGoToDate={goToDate} people={values.people} isAdmin={isAdmin} />

      <div className="form__grid">
        <Field label={isAdmin ? 'Nombre del cliente' : 'Tu nombre'} required error={errors.name}>
          {(p) => <input {...p} className="input" type="text" autoComplete={isAdmin ? 'off' : 'name'} maxLength={60} value={values.name} onChange={(e) => setField('name', e.target.value)} />}
        </Field>
        <Field label="Teléfono" required error={errors.phone} hint="Solo lo usamos para confirmar tu reserva.">
          {(p) => <input {...p} className="input" type="tel" inputMode="tel" autoComplete={isAdmin ? 'off' : 'tel'} maxLength={20} placeholder="987 654 321" value={values.phone} onChange={(e) => setField('phone', e.target.value)} />}
        </Field>
        <Field label="Notas (opcional)" className="form__wide" hint="Alergias, cumpleaños, silla para bebé…">
          {(p) => <textarea {...p} className="input" rows={2} maxLength={200} value={values.notes} onChange={(e) => setField('notes', e.target.value)} />}
        </Field>
      </div>

      {errors.form && (
        <p className="form__error" role="alert" tabIndex={-1}>{errors.form}</p>
      )}

      <div className="form__actions">
        {onCancel && <Button variant="secondary" onClick={onCancel} disabled={submitting}>Cancelar</Button>}
        <Button type="submit" loading={submitting}>{submitting ? 'Guardando…' : submitLabel}</Button>
      </div>
    </form>
  );
}

ReservationForm.propTypes = {
  mode: PropTypes.oneOf(['admin', 'cliente']).isRequired,
  initialValues: PropTypes.shape({
    date: PropTypes.string,
    time: PropTypes.string,
    tableId: PropTypes.string,
    people: PropTypes.number,
  }),
  date: PropTypes.string,
  onDateChange: PropTypes.func,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func,
  submitLabel: PropTypes.string,
};
