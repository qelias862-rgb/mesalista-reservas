import { useEffect, useState } from 'react';

/** Reloj compartido: re-renderiza cada `intervalMs` (useEffect con limpieza del temporizador). */
export default function useNow(intervalMs = 60000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
