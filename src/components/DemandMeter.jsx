import PropTypes from 'prop-types';
import { DEMAND_LEVELS } from '../constants/config';

/** Indicador de demanda: 1–4 barras + color. El texto se ofrece por ARIA y en la leyenda. */
export function DemandMeter({ level }) {
  return (
    <span className="demand" data-level={level} aria-hidden="true">
      <i /><i /><i /><i />
    </span>
  );
}

DemandMeter.propTypes = { level: PropTypes.oneOf(Object.keys(DEMAND_LEVELS)).isRequired };

export function DemandLegend() {
  return (
    <ul className="legend" aria-label="Leyenda de demanda">
      {Object.entries(DEMAND_LEVELS).map(([key, { label }]) => (
        <li key={key}>
          <DemandMeter level={key} />
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}
