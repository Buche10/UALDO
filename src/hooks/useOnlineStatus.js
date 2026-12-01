import { useEffect, useState } from 'react';

/**
 * Estado de conexión del dispositivo (Brief 67p).
 * Por defecto "conectado": solo se desconfía cuando el navegador lo dice.
 */
export function useOnlineStatus() {
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return online;
}
