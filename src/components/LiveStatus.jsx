import { useReservationsContext } from '../context/ReservationsContext';

/** Indicador de conexión en tiempo real (aviso accesible con aria-live). */
export default function LiveStatus() {
  const { online, mode } = useReservationsContext();
  const label = online ? 'En vivo' : 'Reconectando…';
  const title = online
    ? mode === 'http' ? 'Conectado al servidor: los cambios llegan al instante.' : 'Modo local: las pestañas de este navegador se sincronizan al instante.'
    : 'Sin conexión con el servidor. Reintentando automáticamente.';
  return (
    <span className={`live ${online ? 'is-on' : 'is-off'}`} role="status" aria-live="polite" title={title}>
      <span className="live__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
