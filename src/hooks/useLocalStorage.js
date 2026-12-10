import { useEffect, useState } from 'react';

/** useState persistido en localStorage (tolera navegadores con almacenamiento bloqueado). */
export default function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initialValue : JSON.parse(raw);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* almacenamiento no disponible: la app sigue funcionando en memoria */
    }
  }, [key, value]);

  return [value, setValue];
}
