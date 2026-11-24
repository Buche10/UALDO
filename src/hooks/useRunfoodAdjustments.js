import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { can, ABILITIES } from '../services/permissions';
import { getUser } from '../services/auth';
import { getTodayDateString } from '../services/overtimeClient';
import { formatQuantity } from '../services/quantityFormat';
import {
  downloadAdjustmentCsv,
  getAdjustmentSheet,
  markApplied,
  saveAdjustmentSheet,
} from '../services/runfoodAdjustmentsClient';

export const RUNFOOD_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const FALLBACK_ERROR = 'No se pudieron cargar los ajustes de RunFood.';

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
}

/**
 * Estado y acciones de la hoja de ajustes de RunFood (Brief 48p, vuelta 2).
 * La pantalla solo dibuja; aquí viven la consulta, el guardado, la marca y el
 * CSV. Nada se guarda en localStorage.
 */
export function useRunfoodAdjustments(initialDate, isNativeApp) {
  const today = getTodayDateString();
  const user = getUser();
  const allowed = can(user, ABILITIES.INVENTORY_SHEETS_REVIEW);
  const native = isNativeApp === undefined ? Capacitor.isNativePlatform() : Boolean(isNativeApp);

  const [date, setDate] = useState(() =>
    RUNFOOD_DATE_REGEX.test(String(initialDate || '')) ? initialDate : today
  );
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (RUNFOOD_DATE_REGEX.test(String(initialDate || ''))) setDate(initialDate);
  }, [initialDate]);

  const load = useCallback(async (dateToLoad) => {
    setLoading(true);
    setError(null);
    setSheet(null);
    const res = await getAdjustmentSheet(dateToLoad);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || FALLBACK_ERROR);
      return;
    }
    setSheet(res.data);
  }, []);

  useEffect(() => {
    if (allowed) load(date);
  }, [allowed, date, load]);

  const handleSave = async () => {
    setBusy('save');
    setActionError(null);
    setNotice(null);
    const res = await saveAdjustmentSheet(date);
    setBusy(null);
    if (!res.ok) {
      setActionError(res.error || 'No se pudo guardar la hoja.');
      return;
    }
    setSheet(res.data);
    setNotice('Hoja guardada. Ya puedes pasarla a RunFood.');
  };

  const handleMark = async () => {
    setConfirmOpen(false);
    if (!sheet?.id) return;
    setBusy('mark');
    setActionError(null);
    setNotice(null);
    const res = await markApplied(sheet.id);
    setBusy(null);
    if (!res.ok) {
      setActionError(res.error || 'No se pudo marcar la hoja como pasada.');
      return;
    }
    setSheet(res.data);
    setNotice('Hoja marcada como pasada a RunFood.');
  };

  const handleDownload = async () => {
    if (!sheet?.id) return;
    setBusy('download');
    setActionError(null);
    setNotice(null);
    const res = await downloadAdjustmentCsv(sheet.id);
    setBusy(null);
    if (!res.ok || !res.blob) {
      setActionError(res.error || 'No se pudo descargar el CSV.');
      return;
    }

    downloadBlob(res.blob, `ajustes-runfood-${date}.csv`);
    setNotice('CSV descargado.');
  };

  const handleCopy = async (line) => {
    const value = line?.debe_quedar;
    if (!value) {
      setNotice('Esta línea no trae el número que debe quedar.');
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('sin portapapeles');
      await navigator.clipboard.writeText(value);
      setNotice(`Copiado: ${formatQuantity(value)}.`);
    } catch {
      setNotice('No se pudo copiar. Escribe el número a mano.');
    }
  };

  return {
    today,
    allowed,
    native,
    date,
    setDate,
    sheet,
    loading,
    error,
    busy,
    actionError,
    notice,
    confirmOpen,
    load,
    openConfirm: () => setConfirmOpen(true),
    closeConfirm: () => setConfirmOpen(false),
    handleSave,
    handleMark,
    handleDownload,
    handleCopy,
  };
}
