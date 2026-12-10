import PropTypes from 'prop-types';

/** Selector numérico con botones grandes (cómodo en móvil). */
export default function NumberStepper({ value, min, max, onChange, unit = '', ...aria }) {
  const clamp = (n) => Math.min(max, Math.max(min, n));
  return (
    <div className="stepper">
      <button type="button" className="stepper__btn" onClick={() => onChange(clamp(value - 1))} disabled={value <= min} aria-label="Una persona menos">−</button>
      <input
        {...aria}
        className="stepper__input"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(clamp(Number(e.target.value) || min))}
      />
      <span className="stepper__unit" aria-hidden="true">{unit}</span>
      <button type="button" className="stepper__btn" onClick={() => onChange(clamp(value + 1))} disabled={value >= max} aria-label="Una persona más">+</button>
    </div>
  );
}

NumberStepper.propTypes = {
  value: PropTypes.number.isRequired,
  min: PropTypes.number.isRequired,
  max: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  unit: PropTypes.string,
};
