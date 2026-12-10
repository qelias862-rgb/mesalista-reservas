import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorBoundary from './ErrorBoundary';
import { getSnapshot, resetMonitoring } from '../monitoring/vitals';

let shouldFail = true;
function Bomb() {
  if (shouldFail) throw new Error('boom');
  return <p>todo bien</p>;
}

describe('<ErrorBoundary />', () => {
  it('muestra un mensaje amable, registra el error y permite reintentar', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    resetMonitoring();
    shouldFail = true;
    render(<ErrorBoundary><Bomb /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Algo salió mal');
    expect(getSnapshot().errors.at(-1)).toMatchObject({ message: 'boom', source: 'react' });
    shouldFail = false;
    await userEvent.setup().click(screen.getByRole('button', { name: /volver a intentar/i }));
    expect(screen.getByText('todo bien')).toBeInTheDocument();
    spy.mockRestore();
  });
});
