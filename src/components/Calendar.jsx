import { memo, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { DEMAND_LEVELS } from '../constants/config';
import { DemandMeter } from './DemandMeter';
import Button from './ui/Button';
import {
  WEEKDAYS_SHORT,
  addDays,
  formatLabelDate,
  formatMonthYear,
  getMonthMatrix,
  parseISODate,
  todayISO,
} from '../utils/dateUtils';
import { getDayLoad } from '../utils/reservationUtils';

const EMPTY = [];

/**
 * Calendario mensual interactivo. Cada día muestra la demanda (y, para el
 * administrador, el número de reservas). Navegación con teclado: flechas,
 * Inicio/Fin de semana y RePág/AvPág para cambiar de mes.
 */
function Calendar({ selectedDate, onSelect, byDate, minDate, maxDate, showCounts = true, today = todayISO() }) {
  const [view, setView] = useState(() => {
    const d = parseISODate(selectedDate);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const gridRef = useRef(null);
  const refocus = useRef(false);

  // Si la fecha cambia desde fuera (formulario), el calendario muestra su mes.
  useEffect(() => {
    const d = parseISODate(selectedDate);
    setView((v) => (v.year === d.getFullYear() && v.month === d.getMonth() ? v : { year: d.getFullYear(), month: d.getMonth() }));
  }, [selectedDate]);

  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    gridRef.current?.querySelector('[data-selected="true"]')?.focus();
  }, [selectedDate, view]);

  const cells = useMemo(() => getMonthMatrix(view.year, view.month), [view]);
  const loads = useMemo(() => {
    const map = {};
    for (const c of cells) map[c.iso] = getDayLoad(byDate.get(c.iso) ?? EMPTY);
    return map;
  }, [cells, byDate]);

  const isDisabled = (iso) => (minDate && iso < minDate) || (maxDate && iso > maxDate);
  const tabbable = cells.some((c) => c.iso === selectedDate) ? selectedDate : cells.find((c) => c.inMonth).iso;

  const shiftMonth = (delta) => {
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const move = (delta) => {
    const next = addDays(selectedDate, delta);
    if (isDisabled(next)) return;
    refocus.current = true;
    onSelect(next);
  };

  const onKeyDown = (e) => {
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (steps[e.key]) {
      e.preventDefault();
      move(steps[e.key]);
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      const d = parseISODate(selectedDate);
      d.setMonth(d.getMonth() + (e.key === 'PageDown' ? 1 : -1));
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!isDisabled(iso)) {
        refocus.current = true;
        onSelect(iso);
      }
    }
  };

  return (
    <section className="calendar" aria-label="Calendario de reservas">
      <header className="calendar__head">
        <Button variant="ghost" size="sm" onClick={() => shiftMonth(-1)} aria-label="Mes anterior">‹</Button>
        <h2 className="calendar__title" aria-live="polite">{formatMonthYear(view.year, view.month)}</h2>
        <Button variant="ghost" size="sm" onClick={() => shiftMonth(1)} aria-label="Mes siguiente">›</Button>
        <Button variant="secondary" size="sm" onClick={() => onSelect(today)} disabled={isDisabled(today)}>Hoy</Button>
      </header>

      <div className="calendar__weekdays" aria-hidden="true">
        {WEEKDAYS_SHORT.map((d) => <span key={d}>{d}</span>)}
      </div>

      <div ref={gridRef} className="calendar__grid" role="group" aria-label="Días del mes" onKeyDown={onKeyDown}>
        {cells.map((c) => {
          const load = loads[c.iso];
          const selected = c.iso === selectedDate;
          const disabled = isDisabled(c.iso);
          const label = [
            formatLabelDate(c.iso),
            c.iso === today ? 'hoy' : null,
            disabled ? 'no disponible' : null,
            !disabled && showCounts ? `${load.count} ${load.count === 1 ? 'reserva' : 'reservas'}` : null,
            !disabled ? DEMAND_LEVELS[load.level].label : null,
          ].filter(Boolean).join(', ');
          return (
            <button
              key={c.iso}
              type="button"
              className={['day', selected && 'day--selected', !c.inMonth && 'day--out', c.iso === today && 'day--today'].filter(Boolean).join(' ')}
              aria-label={label}
              aria-pressed={selected}
              data-selected={selected}
              tabIndex={c.iso === tabbable ? 0 : -1}
              disabled={disabled}
              onClick={() => onSelect(c.iso)}
            >
              <span className="day__num">{c.day}</span>
              {!disabled ? (
                <span className="day__foot" aria-hidden="true" data-count={showCounts && load.count > 0 ? load.count : undefined}>
                  <DemandMeter level={load.level} />
                </span>
              ) : (
                <span className="day__foot" />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

Calendar.propTypes = {
  selectedDate: PropTypes.string.isRequired,
  onSelect: PropTypes.func.isRequired,
  byDate: PropTypes.instanceOf(Map).isRequired,
  minDate: PropTypes.string,
  maxDate: PropTypes.string,
  showCounts: PropTypes.bool,
  today: PropTypes.string,
};

export default memo(Calendar);
