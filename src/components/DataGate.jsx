import PropTypes from 'prop-types';
import Button from './ui/Button';
import { useReservationsContext } from '../context/ReservationsContext';

function Skeleton({ role }) {
  return (
    <div className="skeleton" role="status" aria-label="Cargando reservas">
      <div className="skeleton__col">
        <span className="skeleton__box" style={{ height: role === 'admin' ? 360 : 320 }} />
      </div>
      <div className="skeleton__col skeleton__col--wide">
        <span className="skeleton__line skeleton__line--title" />
        <span className="skeleton__box" style={{ height: 90 }} />
        <span className="skeleton__box" style={{ height: 280 }} />
      </div>
    </div>
  );
}
Skeleton.propTypes = { role: PropTypes.oneOf(['admin', 'cliente']).isRequired };

/** Muestra esqueleto mientras carga, error con reintento, o la vista cuando hay datos. */
export default function DataGate({ role, children }) {
  const { phase, error, reload } = useReservationsContext();
  if (phase === 'loading') return <Skeleton role={role} />;
  if (phase === 'error') {
    return (
      <div className="state state--error" role="alert">
        <h2>No pudimos cargar las reservas</h2>
        <p>{error}</p>
        <Button onClick={reload}>Reintentar</Button>
      </div>
    );
  }
  return children;
}

DataGate.propTypes = { role: PropTypes.oneOf(['admin', 'cliente']).isRequired, children: PropTypes.node.isRequired };
