import { useCallback, useEffect, useRef, useState } from 'react';
import { getUser } from '../services/auth';
import { can, ABILITIES } from '../services/permissions';
import { getTodayDateString } from '../services/overtimeClient';
import {
  acceptAllComparison,
  decideComparisonLine,
  getRunfoodComparison,
} from '../services/runfoodComparisonClient';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const FALLBACK_ERROR = 'No se pudieron cargar las diferencias con RunFood.';

/**
 * Estado y acciones de la pantalla "Diferencias con RunFood" (Brief 65p).
 * Recarga desde el servidor tras cada decisión y evita envíos duplicados.
 */
export function useRunfoodComparison(initialDate) {
  const today = getTodayDateString();
  const user = getUser();
  const allowed = can(user, ABILITIES.INVENTORY_SHEETS_REVIEW);

  const [date, setDate] = useState(() =>
    DATE_REGEX.test(String(initialDate || '')) ? initialDate : today
  );
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (DATE_REGEX.test(String(initialDate || ''))) {
      setDate(initialDate);
    }
  }, [initialDate]);

  const reload = useCallback(async (dateToLoad = date) => {
    setLoading(true);
    setError(null);
    const res = await getRunfoodComparison(dateToLoad);
    setLoading(false);
    if (!res.ok) {
      setData(null);
      setError(res.error || FALLBACK_ERROR);
      return;
    }
    setData(res.data);
  }, [date]);

  useEffect(() => {
    if (allowed) reload(date);
  }, [allowed, date, reload]);

  const decide = async (lineId, decision, nota = null) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    setNotice(null);

    try {
      const res = await decideComparisonLine(lineId, decision, nota);
      if (!res.ok) {
        setActionError(res.error || 'No se pudo guardar la decisión.');
        return;
      }
      setNotice(decision === 'reconteo' ? 'Reconteo solicitado.' : 'Diferencia aceptada.');
      await reload(date);
    } catch (err) {
      setActionError(err.message || 'No se pudo guardar la decisión.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const acceptAll = async () => {
    if (busyRef.current || !data?.id) return;
    busyRef.current = true;
    setBusy(true);
    setActionError(null);
    setNotice(null);

    try {
      const res = await acceptAllComparison(data.id);
      if (!res.ok) {
        setActionError(res.error || 'No se pudieron aceptar todas las diferencias.');
        return;
      }
      setNotice('Todas las diferencias pendientes quedaron aceptadas.');
      await reload(date);
    } catch (err) {
      setActionError(err.message || 'No se pudieron aceptar todas las diferencias.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return {
    today,
    allowed,
    date,
    setDate,
    data,
    loading,
    error,
    busy,
    actionError,
    notice,
    decide,
    acceptAll,
    reload,
  };
}
