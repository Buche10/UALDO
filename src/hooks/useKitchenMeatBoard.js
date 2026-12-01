import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchKitchenMeatBoard } from '../services/kitchenMeatClient';
import { todayDateString } from '../services/dateStrings';
import { resolveBoardDate } from '../components/kitchenMeat/kitchenMeatHelpers';

const FALLBACK_ERROR = 'No se pudieron cargar las carnes de cocina.';

/**
 * Tabla de carnes de cocina de una fecha (Brief 67p).
 * Carga una vez por fecha y descarta respuestas de una fecha anterior.
 * Sin permiso (`enabled` en false) no llama al motor.
 */
export function useKitchenMeatBoard({ initialDate = null, enabled = true } = {}) {
  const today = todayDateString();
  const [date, setDateState] = useState(() => resolveBoardDate(initialDate, today));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const requestRef = useRef(0);

  const load = useCallback(async (targetDate) => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);

    const res = await fetchKitchenMeatBoard(targetDate);
    if (requestId !== requestRef.current) return;

    setLoading(false);
    if (!res.ok) {
      setData(null);
      setError(res.error || FALLBACK_ERROR);
      return;
    }
    setData(res.data);
  }, []);

  const setDate = useCallback((nextDate) => {
    setDateState(resolveBoardDate(nextDate, today));
  }, [today]);

  // Un aviso del dueño con params.fecha vuelve a abrir la pestaña en esa fecha.
  useEffect(() => {
    const next = resolveBoardDate(initialDate, today);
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

  return { today, date, setDate, data, loading, error, reload: load };
}
