import { memo, useDeferredValue, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import Badge from './ui/Badge';
import Button from './ui/Button';
import { STATUS, STATUS_LABELS } from '../constants/config';
import { getTable, endMinutes, isPeakMinute } from '../utils/reservationUtils';
import { minutesToTime, timeToMinutes } from '../utils/dateUtils';
import { reservationShape } from '../types';

const TONES = { [STATUS.CONFIRMED]: 'ok', [STATUS.COMPLETED]: 'neutral', [STATUS.CANCELLED]: 'danger' };
const FILTERS = [
  { id: 'todas', label: 'Todas' },
  { id: STATUS.CONFIRMED, label: 'Confirmadas' },
  { id: STATUS.COMPLETED, label: 'Completadas' },
  { id: STATUS.CANCELLED, label: 'Canceladas' },
];

const NO_IDS = new Set();

const ReservationItem = memo(function ReservationItem({ r, isNew, onSelect, onComplete, onCancel }) {
  const table = getTable(r.tableId);
  const peak = isPeakMinute(timeToMinutes(r.time));
  return (
    <li className={`item item--${r.status}${isNew ? ' is-new' : ''}${r.pending ? ' is-pending' : ''}`}>
      <button type="button" className="item__main" onClick={() => onSelect(r.id)}>
        <span className="item__time">
          <strong>{r.time}</strong>
          <small>a {minutesToTime(endMinutes(r))}</small>
        </span>
        <span className="item__info">
          <strong>{r.name}</strong>
          <small>{r.people} {r.people === 1 ? 'persona' : 'personas'} · Mesa {r.tableId}{table ? ` (${table.zone})` : ''}</small>
          {r.notes && <small className="item__notes">“{r.notes}”</small>}
        </span>
        <span className="item__tags">
          {peak && <Badge tone="warn" title="Hora de alta demanda">Pico</Badge>}
          <Badge tone={TONES[r.status]}>{STATUS_LABELS[r.status]}</Badge>
        </span>
      </button>
      {r.status === STATUS.CONFIRMED && (
        <div className="item__actions">
          <Button size="sm" variant="secondary" onClick={() => onComplete(r.id)} aria-label={`Completar reserva de ${r.name}`}>Completar</Button>
          <Button size="sm" variant="ghost" onClick={() => onCancel(r.id)} aria-label={`Cancelar reserva de ${r.name}`}>Cancelar</Button>
        </div>
      )}
    </li>
  );
});

ReservationItem.propTypes = {
  r: reservationShape.isRequired,
  isNew: PropTypes.bool,
  onSelect: PropTypes.func.isRequired,
  onComplete: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};

/** Lista del día con búsqueda y filtro por estado. */
function ReservationList({ reservations, onSelect, onComplete, onCancel, highlight = NO_IDS }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('todas');
  const deferred = useDeferredValue(query);

  const visible = useMemo(() => {
    const q = deferred.trim().toLowerCase();
    return reservations.filter(
      (r) => (status === 'todas' || r.status === status) && (!q || r.name.toLowerCase().includes(q) || r.phone.includes(q) || r.tableId.toLowerCase() === q),
    );
  }, [reservations, deferred, status]);

  return (
    <section className="list" aria-label="Reservas del día">
      <div className="list__tools">
        <label className="list__search">
          <span className="sr-only">Buscar por nombre, teléfono o mesa</span>
          <input type="search" className="input" placeholder="Buscar por nombre, teléfono o mesa" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="seg" role="group" aria-label="Filtrar por estado">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={`seg__btn ${status === f.id ? 'is-active' : ''}`} aria-pressed={status === f.id} onClick={() => setStatus(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="empty">{reservations.length === 0 ? 'No hay reservas para este día. Usa «Nueva reserva» o toca un hueco libre en la línea de tiempo.' : 'Ninguna reserva coincide con el filtro.'}</p>
      ) : (
        <ul className="list__items">
          {visible.map((r) => (
            <ReservationItem key={r.id} r={r} isNew={highlight.has(r.id)} onSelect={onSelect} onComplete={onComplete} onCancel={onCancel} />
          ))}
        </ul>
      )}
    </section>
  );
}

ReservationList.propTypes = {
  reservations: PropTypes.arrayOf(reservationShape).isRequired,
  onSelect: PropTypes.func.isRequired,
  onComplete: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  highlight: PropTypes.instanceOf(Set),
};

export default memo(ReservationList);
