import React, { useState } from 'react';
import { X } from 'lucide-react';
import { normalizeRejectReason } from '../../services/ingresosNormalizers';
import {
  ACTIONS,
  CLOSE_BUTTON,
  DIALOG,
  ERROR_ALERT,
  INPUT,
  LABEL,
  MUTED,
  OVERLAY,
  PILL_DANGER,
  PILL_SOFT,
  TITLE,
  disabledStyle,
} from './ingresoStyles';

const MOTIVO_MESSAGE = 'Escribe el motivo del rechazo (de 3 a 255 caracteres).';

/** Motivo obligatorio antes de rechazar un ingreso (Brief 63p). */
export default function RejectIngresoDialog({ ingreso, busy = false, onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);

  const confirm = () => {
    const clean = normalizeRejectReason(reason);
    if (!clean) {
      setError(MOTIVO_MESSAGE);
      return;
    }
    onConfirm(ingreso, clean);
  };

  return (
    <div style={OVERLAY}>
      <div role="dialog" aria-modal="true" aria-labelledby="ingreso-reject-title" className="glass-card" style={DIALOG}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
          <h3 id="ingreso-reject-title" style={TITLE}>Rechazar ingreso</h3>
          <button type="button" onClick={onCancel} aria-label="Cerrar" style={CLOSE_BUTTON}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p style={{ ...MUTED, fontSize: '13px', lineHeight: 1.5 }}>
          {ingreso?.insumo?.nombre || 'El insumo'} vuelve a quien lo anotó con este motivo.
        </p>
        <div>
          <label htmlFor="ingreso-reject-reason" style={LABEL}>Motivo</label>
          <textarea
            id="ingreso-reject-reason"
            rows={3}
            maxLength={255}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setError(null);
            }}
            style={{ ...INPUT, resize: 'vertical', fontFamily: 'inherit' }}
          />
        </div>
        {error && <div role="alert" style={ERROR_ALERT}>{error}</div>}
        <div style={ACTIONS}>
          <button type="button" onClick={onCancel} style={PILL_SOFT}>Cancelar</button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            style={{ ...PILL_DANGER, ...disabledStyle(busy) }}
          >
            {busy ? 'Rechazando...' : 'Rechazar'}
          </button>
        </div>
      </div>
    </div>
  );
}
