import { useCallback, useState } from 'react';
import { annulIngreso } from '../services/ingresosClient';
import { todayDateString } from '../services/dateStrings';
import { useIngresoList } from './useIngresoList';

/**
 * Mis ingresos (Brief 63p): lo que anotó el usuario, con anular y corregir.
 * Si otro ya decidió un ingreso (409), muestra el mensaje y recarga.
 */
export function useMyIngresos({ onlyToday = true } = {}) {
  const today = todayDateString();
  const filters = onlyToday ? { mine: true, fecha: today } : { mine: true };
  const list = useIngresoList(filters);
  const { load } = list;
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [annulTarget, setAnnulTarget] = useState(null);
  const [correcting, setCorrecting] = useState(null);

  const reportFailure = useCallback(async (res) => {
    setActionError(res?.error || 'No se pudo guardar el ingreso.');
    if (res?.conflict) await load();
  }, [load]);

  const annul = useCallback(async (ingreso) => {
    setAnnulTarget(null);
    setBusy('annul');
    setActionError(null);
    setNotice(null);
    const res = await annulIngreso(ingreso.id);
    setBusy(null);
    if (res.ok) {
      setNotice('Ingreso anulado.');
      await load();
      return;
    }
    await reportFailure(res);
  }, [load, reportFailure]);

  const handleCorrected = useCallback(async (res) => {
    // Cierra antes de recargar: abierto, un segundo envío corregiría con la versión vieja.
    setCorrecting(null);
    if (res.ok) {
      setNotice('Corregido. Queda pendiente de aprobación.');
      await load();
      return;
    }
    await reportFailure(res);
  }, [load, reportFailure]);

  const startCorrect = useCallback((ingreso) => {
    setCorrecting(ingreso);
    setActionError(null);
    setNotice(null);
  }, []);

  const cancelCorrect = useCallback(() => setCorrecting(null), []);

  return {
    ...list,
    today,
    busy,
    actionError,
    notice,
    annulTarget,
    setAnnulTarget,
    annul,
    correcting,
    startCorrect,
    cancelCorrect,
    handleCorrected,
  };
}
