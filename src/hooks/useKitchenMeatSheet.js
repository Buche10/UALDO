import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchKitchenMeatSheet } from '../services/kitchenMeatSheetClient';
import { todayDateString } from '../services/dateStrings';
import { resolveSheetDate } from '../components/kitchenMeat/kitchenMeatHelpers';

const FALLBACK_ERROR = 'No se pudo cargar la planilla de carnes.';

/**
 * Planilla de carnes del día (Brief 71p).
 * Carga una vez por fecha, descarta respuestas de una fecha anterior y deja
 * aplicar la planilla que devuelve el motor al guardar, para no pedir de nuevo.
 * Sin permiso (`enabled` en false) no llama al motor.
 */
export function useKitchenMeatSheet({ initialDate = null, enabled = true } = {}) {
  const today = todayDateString();
  const [date, setDateState] = useState(() => resolveSheetDate(initialDate, today));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);

  const load = useCallback(async (targetDate) => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);

    const res = await fetchKitchenMeatSheet(targetDate);
    if (requestId !== requestRef.current) return res;

    setLoading(false);
    if (!res.ok) {
      setData(null);
      setError(res.error || FALLBACK_ERROR);
      return res;
    }
    setData(res.data);
    return res;
  }, []);

  const setDate = useCallback((nextDate) => {
    setDateState(resolveSheetDate(nextDate, today));
  }, [today]);

  /** Planilla fresca que devuelve el motor al anotar la existencia. */
  const applySheet = useCallback((sheet) => {
    if (!sheet || typeof sheet !== 'object') return;
    requestRef.current += 1;
    setLoading(false);
    setError(null);
    setData(sheet);
  }, []);

  useEffect(() => {
    const next = resolveSheetDate(initialDate, today);
    setDateState((prev) => (prev === next ? prev : next));
  }, [initialDate, today]);

  useEffect(() => {
    if (!enabled) {
      requestRef.current += 1;
      setLoading(false);
      return;
    }
    load(date);
  }, [date, load, enabled]);

  return { today, date, setDate, data, loading, error, reload: load, applySheet };
}
