import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import Button from './ui/Button';
import { RESTAURANT } from '../constants/config';
import { formatLongDate, formatDuration, minutesToTime } from '../utils/dateUtils';
import { endMinutes, getTable } from '../utils/reservationUtils';
import { reservationShape } from '../types';

/** Pantalla de éxito para el cliente. Mueve el foco al título para lectores de pantalla. */
export default function ConfirmationCard({ reservation: r, onNew, onCancel }) {
  const heading = useRef(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const table = getTable(r.tableId);

  return (
    <div className="confirmation">
      <div className="confirmation__check" aria-hidden="true">✓</div>
      <h2 ref={heading} tabIndex={-1}>¡Reserva confirmada, {r.name.split(' ')[0]}!</h2>
      <p className="confirmation__code">Código <strong>{r.code}</strong></p>
      <dl className="detail">
        <div><dt>Restaurante</dt><dd>{RESTAURANT.name}</dd></div>
        <div><dt>Fecha</dt><dd>{formatLongDate(r.date)}</dd></div>
        <div><dt>Hora</dt><dd>{r.time} – {minutesToTime(endMinutes(r))} ({formatDuration(r.duration)})</dd></div>
        <div><dt>Personas</dt><dd>{r.people}</dd></div>
        <div><dt>Mesa</dt><dd>{r.tableId}{table ? ` · ${table.zone}` : ''}</dd></div>
      </dl>
      <p className="muted">Te esperamos. Si no puedes venir, cancela para liberar la mesa a otro cliente.</p>
      <div className="form__actions">
        <Button variant="ghost" onClick={() => onCancel(r.id)}>Cancelar esta reserva</Button>
        <Button onClick={onNew}>Hacer otra reserva</Button>
      </div>
    </div>
  );
}

ConfirmationCard.propTypes = {
  reservation: reservationShape.isRequired,
  onNew: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
};
