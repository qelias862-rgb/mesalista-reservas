import PropTypes from 'prop-types';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Badge from './ui/Badge';
import { STATUS, STATUS_LABELS } from '../constants/config';
import { formatLongDate, formatDuration, minutesToTime } from '../utils/dateUtils';
import { endMinutes, getTable } from '../utils/reservationUtils';
import { reservationShape } from '../types';

export default function ReservationDetail({ reservation: r, onClose, onComplete, onCancel }) {
  const table = getTable(r.tableId);
  const rows = [
    ['Fecha', formatLongDate(r.date)],
    ['Horario', `${r.time} – ${minutesToTime(endMinutes(r))} (${formatDuration(r.duration)})`],
    ['Personas', String(r.people)],
    ['Mesa', `${r.tableId}${table ? ` · ${table.zone} · ${table.capacity} pers.` : ''}`],
    ['Teléfono', r.phone],
    ['Notas', r.notes || '—'],
    ['Código', r.code ?? '—'],
  ];
  return (
    <Modal title={`Reserva de ${r.name}`} onClose={onClose}>
      <p><Badge tone={r.status === STATUS.CONFIRMED ? 'ok' : r.status === STATUS.CANCELLED ? 'danger' : 'neutral'}>{STATUS_LABELS[r.status]}</Badge></p>
      <dl className="detail">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{k === 'Teléfono' ? <a href={`tel:${r.phone.replace(/\D/g, '')}`}>{v}</a> : v}</dd>
          </div>
        ))}
      </dl>
      <div className="form__actions">
        <Button variant="secondary" onClick={onClose}>Cerrar</Button>
        {r.status === STATUS.CONFIRMED && (
          <>
            <Button variant="danger" onClick={() => onCancel(r.id)}>Cancelar reserva</Button>
            <Button onClick={() => onComplete(r.id)}>Marcar completada</Button>
          </>
        )}
      </div>
    </Modal>
  );
}

ReservationDetail.propTypes = {
  reservation: reservationShape.isRequired,
  onClose: PropTypes.func.isRequired,
  onComplete: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
