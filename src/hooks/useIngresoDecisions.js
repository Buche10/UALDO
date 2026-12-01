import { useCallback, useState } from 'react';
import { acceptIngreso, decideIngresos, rejectIngreso } from '../services/ingresosClient';

/**
 * Decisiones sobre ingresos (Brief 63p): aceptar, rechazar y aceptar varios.
 * Después de cada decisión recarga la lista; si otro ya decidió un ingreso
 * (409), muestra el mensaje del motor. Con `decide`, marca los que fallaron.
 */
export function useIngresoDecisions({ reload }) {
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [failures, setFailures] = useState({});
  const [selected, setSelected] = useState([]);

  const finish = useCallback(async (res, successMessage, { resetSelection = false } = {}) => {
    setBusy(null);
    await reload();
    if (!res.ok) {
      setActionError(res.error);
      return;
    }
    const failed = failureMap(res.data?.data?.resultados);
    setFailures(failed);
    const failedIds = Object.keys(failed).map(Number);
    // Tras aceptar varios se suelta la selección; los que fallaron siguen marcados.
    if (resetSelection) setSelected(failedIds);
    setNotice(failedIds.length > 0
      ? 'Algunos ingresos no se pudieron decidir. Quedan marcados con su error.'
      : successMessage);
  }, [reload]);

  const run = useCallback(async (label, call, successMessage) => {
    setBusy(label);
    setActionError(null);
    setNotice(null);
    setFailures({});
    await finish(await call(), successMessage, { resetSelection: label === 'decide' });
  }, [finish]);

  const accept = useCallback((id, version) => (
    run(String(id), () => acceptIngreso(id, version), 'Ingreso aceptado.')
  ), [run]);

  const reject = useCallback((id, version, reason) => (
    run(String(id), () => rejectIngreso(id, reason, version), 'Ingreso rechazado. Vuelve a quien lo anotó.')
  ), [run]);

  const acceptSelected = useCallback((items) => {
    const refs = items.map(({ id, version }) => ({ id, version }));
    const count = items.length === 1 ? '1 ingreso' : `${items.length} ingresos`;
    return run('decide', () => decideIngresos({ accept: refs }), `Se aceptaron ${count}.`);
  }, [run]);

  const toggle = useCallback((id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));
  }, []);

  const clear = useCallback(() => setSelected([]), []);

  return { busy, actionError, notice, failures, selected, toggle, clear, accept, reject, acceptSelected };
}

function failureMap(resultados) {
  const map = {};
  for (const result of Array.isArray(resultados) ? resultados : []) {
    if (result?.ok === false && result.id) map[result.id] = result.error || 'No se pudo decidir este ingreso.';
  }
  return map;
}
