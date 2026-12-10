import { memo, useMemo } from 'react';
import PropTypes from 'prop-types';
import { CLOSE_MIN, OPEN_MIN, SLOT_STEP, STATUS, TABLES } from '../constants/config';
import { minutesToTime, nowMinutes, timeToMinutes, todayISO } from '../utils/dateUtils';
import { endMinutes, isPeakMinute } from '../utils/reservationUtils';
import { reservationShape } from '../types';

const NO_IDS = new Set();
const COLS = (CLOSE_MIN - OPEN_MIN) / SLOT_STEP;
const SLOT_STARTS = Array.from({ length: COLS }, (_, i) => OPEN_MIN + i * SLOT_STEP);

/** Celdas de fondo (mesa × media hora). Memorizadas: solo cambian con la fecha o el "ahora". */
const GridCells = memo(function GridCells({ date, pastBefore, onSelectEmpty }) {
  return TABLES.flatMap((t, r) =>
    SLOT_STARTS.map((m, c) => {
      const past = pastBefore !== null && m + SLOT_STEP <= pastBefore;
      const cls = ['cell', m % 60 === 0 && 'cell--hour', isPeakMinute(m) && 'cell--peak', past && 'cell--past'].filter(Boolean).join(' ');
      return (
        <div
          key={`${t.id}-${m}`}
          className={cls}
          style={{ gridRow: r + 2, gridColumn: c + 2 }}
          onClick={past || !onSelectEmpty ? undefined : () => onSelectEmpty({ date, tableId: t.id, time: minutesToTime(m) })}
        />
      );
    }),
  );
});

GridCells.propTypes = { date: PropTypes.string.isRequired, pastBefore: PropTypes.number, onSelectEmpty: PropTypes.func };

/**
 * Línea de tiempo de ocupación: filas = mesas, columnas = bloques de 30 min.
 * Cada reserva es un bloque que ocupa su mesa; los choques serían visibles
 * (y el sistema no los permite). Con el clic en un hueco se crea una reserva.
 */
function AvailabilityGrid({ date, reservations, now, onSelectReservation, onSelectEmpty, highlight = NO_IDS }) {
  const isToday = date === todayISO(now);
  const nowMin = nowMinutes(now);
  const showNow = isToday && nowMin >= OPEN_MIN && nowMin <= CLOSE_MIN;
  const pastBefore = isToday ? nowMin : date < todayISO(now) ? Infinity : null;

  const tableIndex = useMemo(() => new Map(TABLES.map((t, i) => [t.id, i])), []);
  const blocks = reservations.filter((r) => r.status !== STATUS.CANCELLED);

  return (
    <div className="timeline" role="region" aria-label="Ocupación de mesas por hora" tabIndex={0}>
      <div className="timeline__grid" style={{ '--cols': COLS }}>
        <div className="timeline__corner" style={{ gridRow: 1, gridColumn: 1 }}>Mesa</div>
        {SLOT_STARTS.filter((m) => m % 60 === 0).map((m) => (
          <div key={m} className="timeline__hour" style={{ gridRow: 1, gridColumn: `${(m - OPEN_MIN) / SLOT_STEP + 2} / span 2` }}>
            {minutesToTime(m)}
          </div>
        ))}

        {TABLES.map((t, r) => (
          <div key={t.id} className="timeline__table" style={{ gridRow: r + 2, gridColumn: 1 }}>
            <strong>{t.id}</strong>
            <span>{t.capacity} pers.<span className="zone"> · {t.zone}</span></span>
          </div>
        ))}

        <GridCells date={date} pastBefore={pastBefore} onSelectEmpty={onSelectEmpty} />

        {blocks.map((r) => {
          const start = (timeToMinutes(r.time) - OPEN_MIN) / SLOT_STEP;
          const span = Math.ceil((endMinutes(r) - timeToMinutes(r.time)) / SLOT_STEP);
          return (
            <button
              key={r.id}
              type="button"
              className={`block block--${r.status}${highlight.has(r.id) ? ' is-new' : ''}${r.pending ? ' is-pending' : ''}`}
              style={{ gridRow: tableIndex.get(r.tableId) + 2, gridColumn: `${start + 2} / span ${span}` }}
              onClick={() => onSelectReservation(r.id)}
              aria-label={`${r.name} ${r.people} pers., mesa ${r.tableId}, de ${r.time} a ${minutesToTime(endMinutes(r))}, ${r.status}`}
              title={`${r.name} · ${r.people} pers. · ${r.time}–${minutesToTime(endMinutes(r))}`}
            >
              <span className="block__name">{r.name}</span>{' '}
              <span className="block__meta">{r.people} pers.</span>
            </button>
          );
        })}

        {showNow && (
          <div
            className="timeline__now"
            style={{ left: `calc(var(--label-w) + (100% - var(--label-w)) * ${(nowMin - OPEN_MIN) / (CLOSE_MIN - OPEN_MIN)})` }}
            aria-hidden="true"
          >
            <span>Ahora</span>
          </div>
        )}
      </div>
    </div>
  );
}

AvailabilityGrid.propTypes = {
  date: PropTypes.string.isRequired,
  reservations: PropTypes.arrayOf(reservationShape).isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
  onSelectReservation: PropTypes.func.isRequired,
  onSelectEmpty: PropTypes.func,
  highlight: PropTypes.instanceOf(Set),
};

export default memo(AvailabilityGrid);
