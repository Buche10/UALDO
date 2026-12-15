import { useState } from 'react';
import { finishKitchenMeatSheet, saveKitchenMeatCount } from '../../../services/kitchenMeatSheetClient';
import { changedLines, existenceErrors, lineBatches } from './kitchenSheetHelpers';

const SAVE_NOTICE = 'Existencia guardada.';
const SAVE_ERROR = 'No se pudo guardar la existencia.';
const FINISH_ERROR = 'No se pudo terminar la planilla.';
export const FIX_FIELDS_MESSAGE = 'Revisa los cortes marcados antes de guardar.';

/**
 * Guardar y terminar una ubicación de la planilla (Brief 71p_fix).
 * Valida antes de enviar, captura cualquier error del cliente y siempre libera
 * el estado de envío, para que los botones nunca queden trabados.
 * `saving` es `{ place, action }` mientras hay un envío, o null.
 */
export function useSheetSubmit({ model, cortes, drafts, onNotice, onInvalid }) {
  const [saving, setSaving] = useState(null);
  const [failure, setFailure] = useState(null);
  const [missing, setMissing] = useState([]);

  const sendChanges = async (place) => {
    let fresh = null;
    for (const batch of lineBatches(changedLines(cortes, drafts, place))) {
      const res = await saveKitchenMeatCount({ date: model.date, location: place, lines: batch });
      if (!res.ok) return res;
      fresh = res.data;
    }
    return { ok: true, data: fresh };
  };

  const begin = (place, action) => {
    if (saving) return false;
    const invalid = existenceErrors(cortes, drafts, place);
    if (Object.keys(invalid).length > 0) {
      onInvalid(invalid);
      setFailure(FIX_FIELDS_MESSAGE);
      return false;
    }
    setSaving({ place, action });
    setFailure(null);
    return true;
  };

  const run = async (place, action, task) => {
    if (!begin(place, action)) return;
    try {
      await task();
    } catch (error) {
      setFailure(error?.message || SAVE_ERROR);
    } finally {
      setSaving(null);
    }
  };

  const save = (place) => run(place, 'save', async () => {
    const res = await sendChanges(place);
    if (!res.ok) {
      setFailure(res.error || SAVE_ERROR);
      return;
    }
    if (res.data) model.applySheet(res.data);
    onNotice(SAVE_NOTICE);
  });

  const finish = (place) => run(place, 'finish', async () => {
    const saved = await sendChanges(place);
    if (!saved.ok) {
      setFailure(saved.error || SAVE_ERROR);
      return;
    }
    const res = await finishKitchenMeatSheet({ date: model.date, location: place });
    setMissing(res.faltantes ?? []);
    if (!res.ok) {
      setFailure(res.mensaje || res.error || FINISH_ERROR);
      return;
    }
    onNotice(res.mensaje);
    model.reload(model.date);
  });

  const reset = () => {
    setMissing([]);
    setFailure(null);
  };

  return { saving, failure, missing, save, finish, reset };
}
