import { useEffect, useState } from 'react';
import { getControlSheets } from '../services/controlSheetsClient';

/**
 * Planillas activas del área del conteo (Brief 48p).
 *
 * Si la llamada falla o no hay planillas, devuelve una lista vacía y el conteo
 * sigue funcionando como hoy. Nunca bloquea la pantalla.
 *
 * @param {string|null|undefined} location
 * @returns {{ sheets: Array<object>, loading: boolean }}
 */
export function useControlSheets(location) {
  const [sheets, setSheets] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;

    if (!location) {
      setSheets([]);
      setLoading(false);
      return () => {
        alive = false;
      };
    }

    setLoading(true);
    getControlSheets()
      .then((res) => {
        if (!alive) return;
        const rows = res.ok && Array.isArray(res.data) ? res.data : [];
        setSheets(rows.filter((sheet) => sheet.location === location));
      })
      .catch(() => {
        if (alive) setSheets([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [location]);

  return { sheets, loading };
}
