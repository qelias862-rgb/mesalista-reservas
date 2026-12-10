import { useCallback, useEffect, useMemo, useState } from 'react';
import PerformancePanel from '../components/PerformancePanel';
import useHotkeys from '../hooks/useHotkeys';
import Calendar from '../components/Calendar';
import AvailabilityGrid from '../components/AvailabilityGrid';
import ReservationList from '../components/ReservationList';
import ReservationForm from '../components/ReservationForm';
import ReservationDetail from '../components/ReservationDetail';
import StatsBar from '../components/StatsBar';
import { DemandLegend, DemandMeter } from '../components/DemandMeter';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useReservationsContext } from '../context/ReservationsContext';
import { useToast } from '../context/ToastContext';
import { DEMAND_LEVELS } from '../constants/config';
import { addDays, formatLongDate, todayISO } from '../utils/dateUtils';
import { getDayLoad, sortByTime } from '../utils/reservationUtils';

const EMPTY = [];

export default function AdminView() {
  const { reservations, byDate, now, mode, highlight, addReservation, setStatus, cancelReservation, restoreReservation, resetDemo, clearAll } = useReservationsContext();
  const { push } = useToast();
  const today = todayISO(now);

  const [date, setDate] = useState(today);
  const [creating, setCreating] = useState(null); // valores iniciales del formulario
  const [selectedId, setSelectedId] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind, id? }

  useEffect(() => {
    document.title = `Administración · ${formatLongDate(date)} · MesaLista`;
  }, [date]);

  const dayList = useMemo(() => sortByTime(byDate.get(date) ?? EMPTY), [byDate, date]);
  const load = useMemo(() => getDayLoad(dayList), [dayList]);
  const selected = selectedId ? reservations.find((r) => r.id === selectedId) : null;

  const openNew = useCallback((initial = {}) => setCreating({ date, ...initial }), [date]);
  const closeNew = useCallback(() => setCreating(null), []);
  const closeDetail = useCallback(() => setSelectedId(null), []);
  const closeConfirm = useCallback(() => setConfirm(null), []);
  const askCancel = useCallback((id) => setConfirm({ kind: 'cancel', id }), []);

  // Deshacer: restaura la reserva (la API verifica que la mesa siga libre).
  const undo = useCallback(
    async (id) => {
      const result = await restoreReservation(id);
      if (result.ok) push('Reserva restaurada.');
      else push(result.message, 'error');
    },
    [restoreReservation, push],
  );

  const complete = useCallback(
    async (id) => {
      setSelectedId(null);
      const result = await setStatus(id, 'completada');
      if (!result.ok) return push(result.message, 'error');
      return push('Reserva marcada como completada. La mesa queda libre.', 'success', { action: { label: 'Deshacer', onClick: () => undo(id) } });
    },
    [setStatus, push, undo],
  );

  const handleCreate = async (values) => {
    const result = await addReservation(values);
    if (result.ok) {
      const r = result.reservation;
      push(`Reserva confirmada: ${r.name}, mesa ${r.tableId} a las ${r.time}.`);
      setDate(r.date);
      setCreating(null);
    }
    return result;
  };

  const runConfirm = async () => {
    const current = confirm;
    setConfirm(null);
    if (current.kind === 'cancel') {
      setSelectedId(null);
      const result = await cancelReservation(current.id);
      if (!result.ok) return push(result.message, 'error');
      return push('Reserva cancelada. La mesa quedó libre para ese horario.', 'info', { action: { label: 'Deshacer', onClick: () => undo(current.id) } });
    }
    const result = await (current.kind === 'reset' ? resetDemo() : clearAll());
    if (!result.ok) return push(result.message, 'error');
    return push(current.kind === 'reset' ? 'Se restablecieron los datos de ejemplo.' : 'Se eliminaron todas las reservas.', 'info');
  };

  // Atajos de teclado (solo cuando no hay ventanas abiertas).
  const hotkeys = useMemo(
    () => ({
      n: () => date >= today && openNew(),
      t: () => setDate(today),
      '[': () => setDate((d) => addDays(d, -1)),
      ']': () => setDate((d) => addDays(d, 1)),
    }),
    [date, today, openNew],
  );
  useHotkeys(hotkeys, !creating && !selectedId && !confirm);

  const confirmText = {
    cancel: { title: 'Cancelar reserva', message: 'La reserva quedará como cancelada y la mesa se liberará de inmediato. ¿Continuar?', label: 'Sí, cancelar', danger: true },
    reset: { title: 'Restablecer datos de ejemplo', message: 'Se reemplazarán todas las reservas actuales por datos de demostración.', label: 'Restablecer', danger: false },
    clear: { title: 'Vaciar reservas', message: 'Se eliminarán todas las reservas guardadas. No se puede deshacer.', label: 'Vaciar todo', danger: true },
  }[confirm?.kind];

  return (
    <div className="admin">
      <aside className="admin__side" aria-label="Calendario y resumen">
        <div className="card">
          <Calendar selectedDate={date} onSelect={setDate} byDate={byDate} today={today} />
          <DemandLegend />
        </div>
      </aside>

      <div className="admin__main">
        <header className="day-head">
          <div>
            <h1 className="day-head__title">{formatLongDate(date)}</h1>
            <p className="day-head__sub">
              <DemandMeter level={load.level} /> {DEMAND_LEVELS[load.level].label} en horas pico
              {date === today && ' · Hoy'}
            </p>
          </div>
          <Button icon="+" onClick={() => openNew()} disabled={date < today}>Nueva reserva</Button>
        </header>

        <p className="shortcuts muted">
          Atajos: <kbd>N</kbd> nueva reserva · <kbd>T</kbd> hoy · <kbd>[</kbd> <kbd>]</kbd> día anterior / siguiente
        </p>

        <StatsBar date={date} dayList={dayList} now={now} />

        <section className="card" aria-labelledby="h-timeline">
          <div className="card__head">
            <h2 id="h-timeline">Ocupación de mesas</h2>
            <p className="muted">Toca un hueco libre para reservar esa mesa y hora. Las franjas ámbar son horas pico.</p>
            <p className="muted timeline-hint">← Desliza para ver todas las horas →</p>
          </div>
          <AvailabilityGrid
            date={date}
            reservations={dayList}
            now={now}
            onSelectReservation={setSelectedId}
            onSelectEmpty={date < today ? undefined : openNew}
            highlight={highlight}
          />
        </section>

        <section className="card" aria-labelledby="h-list">
          <div className="card__head">
            <h2 id="h-list">Reservas del día</h2>
          </div>
          <ReservationList reservations={dayList} onSelect={setSelectedId} onComplete={complete} onCancel={askCancel} highlight={highlight} />
        </section>

        <section className="card card--quiet" aria-labelledby="h-demo">
          <h2 id="h-demo" className="card__small">Datos de demostración</h2>
          <p className="muted">
            {mode === 'http'
              ? 'Las reservas viven en el servidor y llegan en tiempo real a todos los dispositivos conectados.'
              : 'Modo local: las reservas se guardan en este navegador. Abre la vista Cliente en otra pestaña y verás los cambios al instante.'}
          </p>
          <div className="form__actions form__actions--start">
            <Button size="sm" variant="secondary" onClick={() => setConfirm({ kind: 'reset' })}>Restablecer ejemplos</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm({ kind: 'clear' })}>Vaciar reservas</Button>
          </div>
        </section>

        <PerformancePanel />
      </div>

      {creating && (
        <Modal title="Nueva reserva" onClose={closeNew} size="lg">
          <ReservationForm mode="admin" initialValues={creating} onSubmit={handleCreate} onCancel={closeNew} submitLabel="Guardar reserva" />
        </Modal>
      )}
      {selected && <ReservationDetail reservation={selected} onClose={closeDetail} onComplete={complete} onCancel={askCancel} />}
      {confirm && (
        <ConfirmDialog title={confirmText.title} message={confirmText.message} confirmLabel={confirmText.label} danger={confirmText.danger} onConfirm={runConfirm} onClose={closeConfirm} />
      )}
    </div>
  );
}
