import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider, useToast } from './ToastContext';

function Demo({ onUndo }) {
  const { push } = useToast();
  return <button type="button" onClick={() => push('Reserva cancelada.', 'info', { action: { label: 'Deshacer', onClick: onUndo } })}>mostrar</button>;
}

describe('ToastProvider', () => {
  it('muestra un aviso con acción «Deshacer» y la ejecuta', async () => {
    const onUndo = jest.fn();
    const user = userEvent.setup();
    render(<ToastProvider><Demo onUndo={onUndo} /></ToastProvider>);
    await user.click(screen.getByRole('button', { name: 'mostrar' }));
    expect(screen.getByText('Reserva cancelada.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Reserva cancelada.')).not.toBeInTheDocument();
  });

  it('el aviso se cierra solo tras unos segundos', () => {
    jest.useFakeTimers();
    render(<ToastProvider><Demo onUndo={() => {}} /></ToastProvider>);
    act(() => screen.getByRole('button', { name: 'mostrar' }).click());
    expect(screen.getByText('Reserva cancelada.')).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(9500));
    expect(screen.queryByText('Reserva cancelada.')).not.toBeInTheDocument();
    jest.useRealTimers();
  });
});
