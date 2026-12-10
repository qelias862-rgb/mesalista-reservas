import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminView from './AdminView';
import DataGate from '../components/DataGate';
import { ReservationsProvider } from '../context/ReservationsContext';
import { ToastProvider } from '../context/ToastContext';
import { createLocalAdapter } from '../services/localAdapter';

const adminAdapter = () => {
  window.sessionStorage.setItem('mesalista:sesion', '1');
  return createLocalAdapter({ latency: 0 });
};

const setup = (api = adminAdapter()) => {
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <ReservationsProvider api={api}>
        <DataGate role="admin"><AdminView /></DataGate>
      </ReservationsProvider>
    </ToastProvider>,
  );
  return { user };
};

describe('<AdminView /> (integración)', () => {
  it('muestra un esqueleto de carga y luego el panel con la ocupación de mesas', async () => {
    setup();
    expect(screen.getByRole('status', { name: /cargando reservas/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /ocupación de mesas/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /nueva reserva/i })).toBeEnabled();
  });

  it('la tecla N abre el formulario de nueva reserva y Esc lo cierra', async () => {
    const { user } = setup();
    await screen.findByRole('heading', { name: /ocupación de mesas/i });
    await user.keyboard('n');
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('cancelar una reserva muestra «Deshacer» y restaurarla la devuelve a confirmada', async () => {
    const { user } = setup();
    await screen.findByRole('heading', { name: /ocupación de mesas/i });
    const [first] = await screen.findAllByRole('button', { name: /^Cancelar reserva de /i });
    const name = first.getAttribute('aria-label').replace('Cancelar reserva de ', '');
    await user.click(first);
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /sí, cancelar/i }));
    expect(await screen.findByText(/Reserva cancelada\. La mesa quedó libre/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: `Cancelar reserva de ${name}` })).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(await screen.findByText('Reserva restaurada.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: `Cancelar reserva de ${name}` })).toBeInTheDocument();
  });

  it('muestra error con «Reintentar» si la API no responde', async () => {
    const base = adminAdapter();
    const api = { ...base, list: jest.fn().mockRejectedValueOnce(new Error('x')).mockImplementation(() => base.list()) };
    const { user } = setup(api);
    expect(await screen.findByRole('alert')).toHaveTextContent(/No pudimos cargar las reservas/);
    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('heading', { name: /ocupación de mesas/i })).toBeInTheDocument();
  });
});
