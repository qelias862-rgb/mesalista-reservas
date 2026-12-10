import PropTypes from 'prop-types';
import { RESTAURANT } from '../constants/config';
import LiveStatus from './LiveStatus';
import Button from './ui/Button';
import { useReservationsContext } from '../context/ReservationsContext';

const ROLES = [
  { id: 'cliente', label: 'Cliente' },
  { id: 'admin', label: 'Administrador' },
];

export default function Header({ role, onRoleChange }) {
  const { isAdmin, logout } = useReservationsContext();
  // Pestañas con navegación por flechas (patrón WAI-ARIA "tabs").
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const other = ROLES.find((r) => r.id !== role);
    onRoleChange(other.id);
    requestAnimationFrame(() => document.getElementById(`tab-${other.id}`)?.focus());
  };

  return (
    <header className="header">
      <div className="header__inner">
        <a className="brand" href="#contenido" title="Ir al contenido">
          <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true" focusable="false">
            <rect width="32" height="32" rx="8" fill="currentColor" />
            <circle cx="16" cy="16" r="7.5" fill="none" stroke="#fff" strokeWidth="2" />
            <path d="M16 11v5l3.5 2" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="brand__text">
            <strong>MesaLista</strong>
            <small>{RESTAURANT.name}</small>
          </span>
        </a>

        <div className="roles" role="tablist" aria-label="Elegir vista" onKeyDown={onKeyDown}>
          {ROLES.map((r) => (
            <button
              key={r.id}
              id={`tab-${r.id}`}
              type="button"
              role="tab"
              aria-selected={role === r.id}
              aria-controls="panel-vista"
              tabIndex={role === r.id ? 0 : -1}
              className={`roles__tab ${role === r.id ? 'is-active' : ''}`}
              onClick={() => onRoleChange(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
        <LiveStatus />
        {isAdmin && role === 'admin' && <Button variant="ghost" size="sm" onClick={logout}>Cerrar sesión</Button>}
      </div>
    </header>
  );
}

Header.propTypes = {
  role: PropTypes.oneOf(['admin', 'cliente']).isRequired,
  onRoleChange: PropTypes.func.isRequired,
};
