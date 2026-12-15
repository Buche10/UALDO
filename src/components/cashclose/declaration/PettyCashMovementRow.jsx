import React, { useState } from 'react';
import { Ban } from 'lucide-react';
import { formatUsd } from '../../../services/money';
import { voidCashOutflow } from '../../../services/cashCloseClient';

// Igual que en las salidas (Brief 72p_fix): anular pide un motivo escrito.
const MIN_MOTIVO = 3;
const MAX_MOTIVO = 200;

const ROW_STYLE = {
  padding: '10px 12px',
  borderRadius: '12px',
  background: 'var(--surface-soft)',
  border: '1px solid var(--border-glass)',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
};

const VOID_BTN_STYLE = {
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  padding: '4px 10px',
  borderRadius: '9999px',
  border: '1px solid var(--border-error)',
  background: 'var(--error-soft)',
  color: 'var(--error)',
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer',
};

/**
 * Un movimiento de caja chica, con "Anular" para los propios (auditoría 74p).
 */
export default function PettyCashMovementRow({ item, canVoid = false, onVoided }) {
  const [confirming, setConfirming] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState(null);
  const [voiding, setVoiding] = useState(false);
  const esIngreso = item.tipo === 'ingreso';

  const openConfirm = () => {
    setConfirming(true);
    setMotivo('');
    setError(null);
  };

  const confirmVoid = async () => {
    const limpio = motivo.trim();
    if (limpio.length < MIN_MOTIVO || limpio.length > MAX_MOTIVO) {
      setError(`Escribe el motivo de anulación (entre ${MIN_MOTIVO} y ${MAX_MOTIVO} caracteres).`);
      return;
    }
    setError(null);
    setVoiding(true);
    try {
      const res = await voidCashOutflow(item.id, limpio);
      if (res.ok) {
        setConfirming(false);
        onVoided?.();
      } else {
        setError(res.error || 'No se pudo anular el movimiento.');
      }
    } catch {
      setError('No se pudo anular el movimiento. Intenta de nuevo.');
    } finally {
      setVoiding(false);
    }
  };

  return (
    <div style={ROW_STYLE}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: esIngreso ? 'var(--accent)' : 'var(--text-main)' }}>
              {esIngreso ? 'Entró' : 'Salió'}
            </span>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>{item.detalle}</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {item.registrado_por}{item.hora ? ` · ${item.hora}` : ''}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <strong style={{ fontSize: '13px', color: 'var(--text-main)' }}>{formatUsd(item.monto)}</strong>
          {canVoid && item.es_mio && !confirming && (
            <button type="button" onClick={openConfirm} style={VOID_BTN_STYLE}>
              <Ban size={12} aria-hidden="true" />
              <span>Anular</span>
            </button>
          )}
        </div>
      </div>

      {confirming && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid var(--border-glass)', paddingTop: '8px' }}>
          {error && <span role="alert" style={{ fontSize: '11px', color: 'var(--error)' }}>{error}</span>}
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="text"
              className="form-input"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Motivo de anulación"
              aria-label="Motivo de anulación"
              maxLength={MAX_MOTIVO}
              style={{ flex: '1 1 160px', fontSize: '12px', padding: '6px 8px' }}
            />
            <button
              type="button"
              disabled={voiding}
              onClick={confirmVoid}
              style={{ padding: '6px 12px', borderRadius: '9999px', border: 'none', background: 'var(--error)', color: 'var(--ualdo-blanco)', fontSize: '11px', fontWeight: 600, cursor: voiding ? 'not-allowed' : 'pointer' }}
            >
              {voiding ? 'Anulando...' : 'Confirmar'}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              style={{ padding: '6px 12px', borderRadius: '9999px', border: '1px solid var(--border-glass)', background: 'var(--chip-bg)', color: 'var(--text-main)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
