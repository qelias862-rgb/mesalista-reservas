import PropTypes from 'prop-types';
import Button from './ui/Button';
import { formatShortDate } from '../utils/dateUtils';

/** Mensaje en vivo (aria-live) sobre la disponibilidad de la combinación elegida. */
export default function AvailabilityHint({ time, assigned, notice, dayFull, nextDate, onGoToDate, people, isAdmin }) {
  let tone = 'info';
  let content = <p>Elige un horario para ver qué mesa te corresponde.</p>;

  if (notice) {
    tone = 'warn';
    content = <p>{notice}</p>;
  } else if (dayFull) {
    tone = 'warn';
    content = (
      <>
        <p><strong>No quedan mesas</strong> para {people} {people === 1 ? 'persona' : 'personas'} ese día.</p>
        {nextDate && (
          <Button size="sm" variant="secondary" onClick={() => onGoToDate(nextDate)}>
            Ver {formatShortDate(nextDate)} (primer día con lugar)
          </Button>
        )}
      </>
    );
  } else if (time && assigned) {
    tone = 'ok';
    content = (
      <p>
        <strong>Hay mesa a las {time}.</strong>{' '}
        {isAdmin
          ? `Se asignará la ${assigned.id} (${assigned.zone}, ${assigned.capacity} personas).`
          : `Te asignaremos una mesa de ${assigned.zone.toLowerCase()} para ${people} ${people === 1 ? 'persona' : 'personas'}.`}
      </p>
    );
  }

  return (
    <div className={`hint hint--${tone}`} aria-live="polite">
      {content}
    </div>
  );
}

AvailabilityHint.propTypes = {
  time: PropTypes.string,
  assigned: PropTypes.shape({ id: PropTypes.string, zone: PropTypes.string, capacity: PropTypes.number }),
  notice: PropTypes.string,
  dayFull: PropTypes.bool,
  nextDate: PropTypes.string,
  onGoToDate: PropTypes.func.isRequired,
  people: PropTypes.number.isRequired,
  isAdmin: PropTypes.bool,
};
