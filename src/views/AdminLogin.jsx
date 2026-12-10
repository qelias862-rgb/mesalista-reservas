import { useEffect, useRef, useState } from 'react';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import { useReservationsContext } from '../context/ReservationsContext';
import { RESTAURANT } from '../constants/config';

/** Acceso del administrador: sin sesión no se muestran reservas con datos personales. */
export default function AdminLogin() {
  const { login } = useReservationsContext();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const userRef = useRef(null);
  const passRef = useRef(null);

  useEffect(() => {
    document.title = `Acceso de administrador · ${RESTAURANT.name}`;
    userRef.current?.focus();
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    const missing = {};
    if (!username.trim()) missing.username = 'Escribe el usuario.';
    if (!password) missing.password = 'Escribe la contraseña.';
    if (missing.username || missing.password) {
      setErrors(missing);
      (missing.username ? userRef : passRef).current?.focus();
      return;
    }
    setBusy(true);
    setErrors({});
    const result = await login(username.trim(), password);
    setBusy(false);
    if (!result.ok) {
      setErrors({ password: result.message ?? 'No se pudo iniciar sesión.' });
      setPassword('');
      passRef.current?.focus();
    }
  };

  return (
    <div className="login">
      <section className="card card--form login__card" aria-labelledby="h-login">
        <h1 id="h-login" className="login__title">Acceso de administrador</h1>
        <p className="muted">Ingresa tu usuario y contraseña para ver y gestionar las reservas del restaurante.</p>
        <form onSubmit={submit} noValidate className="login__form">
          <Field label="Usuario" required error={errors.username}>
            {(aria) => (
              <input
                {...aria}
                ref={userRef}
                className="input"
                type="text"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            )}
          </Field>
          <Field label="Contraseña" required error={errors.password}>
            {(aria) => (
              <input
                {...aria}
                ref={passRef}
                className="input"
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <Button type="submit" loading={busy}>{busy ? 'Verificando…' : 'Entrar'}</Button>
        </form>
      </section>
    </div>
  );
}
