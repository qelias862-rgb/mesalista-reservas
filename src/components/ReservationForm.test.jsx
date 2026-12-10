import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReservationForm from './ReservationForm';
import { ReservationsProvider } from '../context/ReservationsContext';
import { createLocalAdapter } from '../services/localAdapter';
import { STORAGE_KEY } from '../constants/config';
import { addDays, todayISO } from '../utils/dateUtils';

const DATE = addDays(todayISO(), 10);

// Las 10 mesas ocupadas a las 20:00 ese día -> el horario 20:00 debe aparecer "Lleno".
function seedFullEvening() {
  const list = Array.from({ length: 10 }, (_, i) => ({
    id: `t${i}`, code: `RSV-${i}`, name: `Cliente ${i}`, phone: `9000000${i}`, date: DATE, time: '20:00',
    duration: 90, people: 2, tableId: `M${i + 1}`, notes: '', status: 'confirmada',
  }));
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

const setup = (props = {}) => {
  const onSubmit = props.onSubmit ?? jest.fn(() => ({ ok: true }));
  render(
    <ReservationsProvider api={createLocalAdapter({ latency: 0 })}>
      <ReservationForm mode="cliente" date={DATE} onSubmit={onSubmit} {...props} />
    </ReservationsProvider>,
  );
  return { onSubmit, user: userEvent.setup() };
};

describe('<ReservationForm />', () => {
  it('deshabilita los horarios sin mesa libre (evita duplicados)', async () => {
    seedFullEvening();
    setup();
    await waitFor(() => expect(screen.getByRole('radio', { name: /20:00/ })).toBeDisabled());
    expect(screen.getByRole('radio', { name: /13:00/ })).toBeEnabled();
  });

  it('muestra errores y no cierra si faltan datos', async () => {
    const onSubmit = jest.fn(() => ({ ok: false, errors: { name: 'Ingresa el nombre completo.', time: 'Elige un horario.' } }));
    const { user } = setup({ onSubmit });
    await user.click(screen.getByRole('button', { name: /confirmar reserva/i }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Ingresa el nombre completo.')).toBeInTheDocument();
    expect(screen.getByText('Elige un horario.')).toBeInTheDocument();
  });

  it('envía los valores elegidos y confirma la mesa disponible', async () => {
        // Sin reservas de ejemplo: el resultado no debe depender del día en que se ejecute.
    window.localStorage.setItem(STORAGE_KEY, '[]');
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('radio', { name: /13:00/ }));
    expect(screen.getByText(/Hay mesa a las 13:00/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/tu nombre/i), 'Ana Torres');
    await user.type(screen.getByLabelText(/teléfono/i), '987654321');
    await user.click(screen.getByRole('button', { name: /confirmar reserva/i }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ date: DATE, time: '13:00', name: 'Ana Torres', people: 2 }));
  });

  it('retira la hora elegida si deja de estar libre al cambiar el grupo', async () => {
    // Todas las mesas de 4 o más personas ocupadas a las 13:00
    const list = ['M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10'].map((tableId, i) => ({
      id: `b${i}`, code: `RSV-B${i}`, name: `Grupo ${i}`, phone: `9111111${i}`, date: DATE, time: '13:00',
      duration: 90, people: 4, tableId, notes: '', status: 'confirmada',
    }));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    const { user } = setup();
    await screen.findByRole('radio', { name: /13:00/ });
    await act(async () => {}); // deja terminar la carga asíncrona de datos
    await user.click(screen.getByRole('radio', { name: /13:00/ }));
    await user.click(screen.getByRole('button', { name: /una persona más/i })); // 3 personas: solo caben en mesas de 4+, todas ocupadas
    expect(await screen.findByText(/ya no están disponibles/i)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /13:00/ })).not.toBeChecked();
  });
});
