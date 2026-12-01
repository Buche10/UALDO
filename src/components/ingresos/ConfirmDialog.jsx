import React from 'react';
import { X } from 'lucide-react';
import {
  ACTIONS,
  CLOSE_BUTTON,
  DIALOG,
  MUTED,
  OVERLAY,
  PILL_PRIMARY,
  PILL_SOFT,
  TITLE,
  disabledStyle,
} from './ingresoStyles';

/** Confirmación antes de una acción que no se deshace (Brief 63p). */
export default function ConfirmDialog({ titleId, title, text, confirmLabel, onConfirm, onCancel, busy = false }) {
  return (
    <div style={OVERLAY}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="glass-card" style={DIALOG}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
          <h3 id={titleId} style={TITLE}>{title}</h3>
          <button type="button" onClick={onCancel} aria-label="Cerrar" style={CLOSE_BUTTON}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p style={{ ...MUTED, fontSize: '13px', lineHeight: 1.5 }}>{text}</p>
        <div style={ACTIONS}>
          <button type="button" onClick={onCancel} style={PILL_SOFT}>Cancelar</button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            style={{ ...PILL_PRIMARY, ...disabledStyle(busy) }}
          >
            {busy ? 'Un momento...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
