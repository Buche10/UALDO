import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatSinRecetaNotice } from './kitchenMeatHelpers';
import { warningAlert } from './kitchenMeatStyles';

/** Avisos: comandas de ayer que no llegan y platos vendidos sin receta. */
export default function KitchenMeatNotices({ data }) {
  if (!data) return null;

  return (
    <>
      {!data.comandas_listas && (
        <div role="status" style={{ ...warningAlert, display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
          <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--warning)' }} />
          <span>Las comandas de ayer todavía no llegan de RunFood. La resta se hará sola cuando lleguen.</span>
        </div>
      )}

      {data.sin_receta.length > 0 && (
        <div role="status" style={{ ...warningAlert, display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
          <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--warning)' }} />
          <span>{formatSinRecetaNotice(data.sin_receta)}</span>
        </div>
      )}
    </>
  );
}
