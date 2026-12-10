// Estado de las reservas gestionado con useReducer: todas las transiciones
// (carga, alta optimista, cambio de estado, sincronización remota) están aquí,
// en una función pura que se puede probar sin React.

export const initialState = { items: [], phase: 'loading', error: null, highlight: [] };

export function reservationsReducer(state, action) {
  switch (action.type) {
    case 'load/start':
      return { ...state, phase: 'loading', error: null };

    case 'load/success':
      return { ...state, phase: 'ready', error: null, items: action.items };

    case 'load/error':
      return { ...state, phase: 'error', error: action.message };

    // Alta optimista: se muestra de inmediato marcada como "pendiente".
    case 'add/optimistic':
      return { ...state, items: [...state.items, { ...action.reservation, pending: true }] };

    // El servidor respondió: se cambia la reserva provisional por la definitiva.
    case 'add/resolved': {
      const rest = state.items.filter((r) => r.id !== action.tempId && r.id !== action.reservation.id);
      return { ...state, items: [...rest, action.reservation] };
    }

    case 'add/rollback':
      return { ...state, items: state.items.filter((r) => r.id !== action.tempId) };

    case 'status/set':
      return { ...state, items: state.items.map((r) => (r.id === action.id ? { ...r, status: action.status } : r)) };

    // Lista completa enviada por el servidor / otra pestaña (tiempo real).
    case 'sync': {
      const known = new Set(state.items.map((r) => r.id));
      const ignore = new Set(action.ignoreIds ?? []);
      const fresh = action.items.filter((r) => !known.has(r.id) && !ignore.has(r.id)).map((r) => r.id);
      const pending = state.items.filter((r) => r.pending && !action.items.some((x) => x.id === r.id));
      return {
        ...state,
        phase: state.phase === 'loading' ? 'ready' : state.phase,
        items: [...action.items, ...pending],
        highlight: fresh.length ? [...new Set([...state.highlight, ...fresh])] : state.highlight,
      };
    }

    case 'highlight/clear':
      return state.highlight.length ? { ...state, highlight: [] } : state;

    default:
      return state;
  }
}
