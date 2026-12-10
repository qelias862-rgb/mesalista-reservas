import { Suspense, lazy } from 'react';
import PropTypes from 'prop-types';
import Header from './components/Header';
import DataGate from './components/DataGate';
import ErrorBoundary from './components/ErrorBoundary';
import { ReservationsProvider, useReservationsContext } from './context/ReservationsContext';
import { ToastProvider } from './context/ToastContext';
import useLocalStorage from './hooks/useLocalStorage';
import { ROLE_KEY } from './constants/config';

// Carga diferida: cada vista se descarga solo cuando se usa (menor peso inicial).
const AdminView = lazy(() => import('./views/AdminView'));
const ClientView = lazy(() => import('./views/ClientView'));
const AdminLogin = lazy(() => import('./views/AdminLogin'));

function Loading() {
  return (
    <div className="loading" role="status">
      <span className="loading__dot" aria-hidden="true" />
      Cargando…
    </div>
  );
}

/** Elige la vista: el panel de administración solo se muestra con sesión iniciada. */
function RoleView({ role }) {
  const { isAdmin } = useReservationsContext();
  if (role === 'cliente') return <DataGate role="cliente"><ClientView /></DataGate>;
  if (!isAdmin) return <AdminLogin />;
  return <DataGate role="admin"><AdminView /></DataGate>;
}
RoleView.propTypes = { role: PropTypes.oneOf(['admin', 'cliente']).isRequired };

export default function App() {
  const [role, setRole] = useLocalStorage(ROLE_KEY, 'cliente');
  const safeRole = role === 'cliente' ? 'cliente' : 'admin';

  return (
    <ToastProvider>
      <ReservationsProvider>
        <a className="skip" href="#contenido">Saltar al contenido</a>
        <Header role={safeRole} onRoleChange={setRole} />
        <main id="contenido">
          <div id="panel-vista" role="tabpanel" aria-labelledby={`tab-${safeRole}`} className="view" key={safeRole}>
            <ErrorBoundary key={safeRole}>
              <Suspense fallback={<Loading />}>
                <RoleView role={safeRole} />
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>
        <footer className="footer">
          <p>MesaLista · Prototipo académico · Reservas sincronizadas en tiempo real.</p>
        </footer>
      </ReservationsProvider>
    </ToastProvider>
  );
}
