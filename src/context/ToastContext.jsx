import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';

const ToastContext = createContext(null);
let nextId = 1;

function Toast({ toast, onDismiss }) {
  // Temporizador con limpieza: el aviso se cierra solo a los 5 s.
  const duration = toast.action ? 9000 : 5000; // con «Deshacer» dura más
  useEffect(() => {
    const id = setTimeout(() => onDismiss(toast.id), duration);
    return () => clearTimeout(id);
  }, [toast.id, duration, onDismiss]);

  return (
    <div className={`toast toast--${toast.type}`}>
      <span className="toast__icon" aria-hidden="true">{toast.type === 'error' ? '!' : '✓'}</span>
      <p>{toast.message}</p>
      {toast.action && (
        <button
          type="button"
          className="toast__action"
          onClick={() => {
            toast.action.onClick();
            onDismiss(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" className="toast__close" onClick={() => onDismiss(toast.id)} aria-label="Cerrar aviso">×</button>
    </div>
  );
}

Toast.propTypes = {
  toast: PropTypes.shape({
    id: PropTypes.number,
    type: PropTypes.string,
    message: PropTypes.string,
    action: PropTypes.shape({ label: PropTypes.string, onClick: PropTypes.func }),
  }).isRequired,
  onDismiss: PropTypes.func.isRequired,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const push = useCallback((message, type = 'success', options = {}) => {
    setToasts((list) => [...list.slice(-2), { id: nextId++, message, type, action: options.action }]);
  }, []);
  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

ToastProvider.propTypes = { children: PropTypes.node.isRequired };

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>');
  return ctx;
}
