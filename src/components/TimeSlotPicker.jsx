import { memo, useId } from 'react';
import PropTypes from 'prop-types';

const GROUPS = [
  { label: 'Almuerzo', test: (m) => m < 16 * 60 },
  { label: 'Tarde y noche', test: (m) => m >= 16 * 60 },
];

/** Horarios como botones de radio (flechas del teclado incluidas). Indica pico, lleno y pasado. */
function TimeSlotPicker({ slots, value, onChange, error }) {
  const name = useId();
  const errorId = `${name}-error`;

  return (
    <fieldset className={`slots ${error ? 'slots--error' : ''}`} aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} tabIndex={-1}>
      <legend className="field__label">Hora de llegada <span aria-hidden="true" className="field__req">*</span></legend>
      {GROUPS.map((group) => {
        const items = slots.filter((s) => group.test(s.minutes));
        if (!items.length) return null;
        return (
          <div key={group.label} className="slots__group">
            <p className="slots__title">{group.label}</p>
            <div className="slots__list">
              {items.map((s) => (
                <label key={s.time} className={['chip', s.peak && 'chip--peak', !s.available && 'chip--off'].filter(Boolean).join(' ')}>
                  <input type="radio" name={name} value={s.time} checked={value === s.time} disabled={!s.available} onChange={() => onChange(s.time)} />
                  <span className="chip__time">{s.time}</span>
                  {!s.available ? <span className="chip__tag">{s.past ? 'Pasó' : 'Lleno'}</span> : s.peak ? <span className="chip__tag" title="Hora de alta demanda">Pico</span> : null}
                </label>
              ))}
            </div>
          </div>
        );
      })}
      <p className="field__hint">«Pico» marca las horas de alta demanda: se llenan primero.</p>
      {error && <p id={errorId} className="field__error" role="alert">{error}</p>}
    </fieldset>
  );
}

TimeSlotPicker.propTypes = {
  slots: PropTypes.arrayOf(
    PropTypes.shape({ time: PropTypes.string, minutes: PropTypes.number, available: PropTypes.bool, past: PropTypes.bool, peak: PropTypes.bool }),
  ).isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  error: PropTypes.string,
};

export default memo(TimeSlotPicker);
