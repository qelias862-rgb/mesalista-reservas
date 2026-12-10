import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

beforeEach(() => {
  window.localStorage.setItem('mesalista:rol', JSON.stringify('admin'));
});

describe('<AdminLogin /> (acceso de administrador)', () => {
  it('el panel no se muestra sin sesión: pide usuario y contraseña', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: /acceso de administrador/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
    expect(screen.queryByText(/modo demostración/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cerrar sesión/i })).not.toBeInTheDocument();
  });

  it('muestra un error con una contraseña incorrecta y no abre el panel', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByLabelText(/usuario/i), 'admin');
    await user.type(screen.getByLabelText(/contraseña/i), 'incorrecta');
    await user.click(screen.getByRole('button', { name: /entrar/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/usuario o contraseña incorrectos/i);
    expect(screen.getByRole('heading', { name: /acceso de administrador/i })).toBeInTheDocument();
  });

  it('exige escribir usuario y contraseña antes de enviar', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole('button', { name: /entrar/i }));
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.map((a) => a.textContent)).toEqual(['Escribe el usuario.', 'Escribe la contraseña.']);
    expect(screen.getByLabelText(/usuario/i)).toHaveFocus();
  });

  it('con usuario y contraseña correctos abre el panel, y «Cerrar sesión» vuelve al acceso', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(await screen.findByLabelText(/usuario/i), 'admin');
    await user.type(screen.getByLabelText(/contraseña/i), 'mesalista2026');
    await user.click(screen.getByRole('button', { name: /entrar/i }));
    const logout = await screen.findByRole('button', { name: /cerrar sesión/i }, { timeout: 4000 });
    expect(screen.queryByRole('heading', { name: /acceso de administrador/i })).not.toBeInTheDocument();
    await user.click(logout);
    await waitFor(() => expect(screen.getByRole('heading', { name: /acceso de administrador/i })).toBeInTheDocument());
  });

  it('la vista Cliente sigue abierta sin contraseña', async () => {
    window.localStorage.setItem('mesalista:rol', JSON.stringify('cliente'));
    render(<App />);
    expect(await screen.findByRole('heading', { name: /reserva tu mesa en/i }, { timeout: 4000 })).toBeInTheDocument();
  });
});
