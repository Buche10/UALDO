import React, { useState } from 'react';
import {
  SHEET_REASON_MAX,
  SHEET_REASON_MIN,
  voidKitchenMeatArrival,
} from '../../../services/kitchenMeatSheetClient';
import { useOnlineStatus } from '../../../hooks/useOnlineStatus';
import { formatQuantity } from '../kitchenMeatHelpers';
import { disabledButton, errorAlert, inputBase, labelBase, mutedText, pillButton } from '../kitchenMeatStyles';
import SheetDialog from './SheetDialog';

const FALLBACK_ERROR = 'No se pudo anular la llegada. Vuelve a intentarlo.';

/**
 * Anular una llegada de carne (Brief 71p, sección 3.2).
 * Solo con `meat.kitchen.expected`: corregir inventario no es llenar la planilla.
 */
export default function VoidArrivalDialog({ arrival, cut, onClose, onSuccess }) {
  const online = useOnlineStatus();
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleVoid = async () => {
    if (busy) return;
    const motivo = reason.trim();
    if (motivo.length < SHEET_REASON_MIN) {
      setError(`Escribe un motivo de al menos ${SHEET_REASON_MIN} caracteres.`);
      return;
    }

    setBusy(true);
    setError(null);
    let res;
    try {
      res = await voidKitchenMeatArrival({ id: arrival?.id, reason: motivo });
    } catch (caught) {
      setError(caught?.message || FALLBACK_ERROR);
      return;
    } finally {
      setBusy(false);
    }

    if (!res.ok) {
      setError(res.error || FALLBACK_ERROR);
      return;
    }

    const name = cut?.nombre ?? 'corte';
    onSuccess(`Llegada anulada: ${formatQuantity(arrival.portions)} ${name}.`);
  };

  const canVoid = online && !busy;

  return (
    <SheetDialog
      title="Anular llegada"
      titleId="sheet-void-title"
      onClose={onClose}
      busy={busy}
      footer={(
        <button
          type="button"
          onClick={handleVoid}
          disabled={!canVoid}
          style={{ ...pillButton, width: '100%', ...(canVoid ? {} : disabledButton) }}
        >
          {busy ? 'Anulando...' : 'Anular llegada'}
        </button>
      )}
    >
      <p style={mutedText}>
        {formatQuantity(arrival?.portions)} {cut?.nombre ?? 'Corte'}
        {arrival?.hora ? ` · anotado a las ${arrival.hora}` : ''}
      </p>
      <p style={mutedText}>Ualdo devuelve las porciones a bodega. La cocina lo ve tachado en la planilla.</p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <label htmlFor="sheet-void-reason" style={labelBase}>
          Motivo (obligatorio, de {SHEET_REASON_MIN} a {SHEET_REASON_MAX} caracteres)
        </label>
        <textarea
          id="sheet-void-reason"
          rows={3}
          maxLength={SHEET_REASON_MAX}
          value={reason}
          disabled={busy}
          placeholder="Por ejemplo: se contó dos veces la misma caja"
          onChange={(event) => {
            setReason(event.target.value);
            setError(null);
          }}
          style={{ ...inputBase, resize: 'vertical', fontSize: '13px' }}
        />
      </div>

      {!online && <p role="alert" style={errorAlert}>Necesitas conexión para anular la llegada.</p>}
      {error && <p role="alert" style={errorAlert}>{error}</p>}
    </SheetDialog>
  );
}
