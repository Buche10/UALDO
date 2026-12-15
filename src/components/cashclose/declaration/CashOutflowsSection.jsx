import React, { useState } from 'react';
import { Plus, Ban } from 'lucide-react';
import { formatUsd } from '../../../services/money';
import { normalizeOutflows, voidCashOutflow } from '../../../services/cashCloseClient';
import CashOutflowDialog from './CashOutflowDialog';

// Brief 72p_fix: anular siempre pide un motivo escrito por el jefe.
const MIN_MOTIVO = 3;
const MAX_MOTIVO = 200;
const PETTY_CASH_KINDS = new Set(['caja_chica', 'gasto_caja_chica']);

export default function CashOutflowsSection({ salidas = [], fecha, isClosed = false, onChanged }) {
  const items = normalizeOutflows(salidas).filter((item) => !PETTY_CASH_KINDS.has(item.tipo));
  const [showDialog, setShowDialog] = useState(false);
  const [confirmVoidId, setConfirmVoidId] = useState(null);
  const [voidMotivo, setVoidMotivo] = useState('');
  const [voidError, setVoidError] = useState(null);
  const [voiding, setVoiding] = useState(false);

  const handleOpenVoid = (id) => {
    setConfirmVoidId(id);
    setVoidMotivo('');
    setVoidError(null);
  };

  const handleConfirmVoid = async (id) => {
    const motivo = voidMotivo.trim();
    if (motivo.length < MIN_MOTIVO || motivo.length > MAX_MOTIVO) {
      setVoidError(`Escribe el motivo de anulación (entre ${MIN_MOTIVO} y ${MAX_MOTIVO} caracteres).`);
      return;
    }

    setVoidError(null);
    setVoiding(true);
    try {
      const res = await voidCashOutflow(id, motivo);
      if (res.ok) {
        setConfirmVoidId(null);
        setVoidMotivo('');
        onChanged?.();
      } else {
        setVoidError(res.error || 'No se pudo anular la salida.');
      }
    } catch {
      setVoidError('No se pudo anular la salida. Intenta de nuevo.');
    } finally {
      setVoiding(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--text-main)' }}>
          Lo que salió de la caja hoy
        </h4>
        {!isClosed && (
          <button
            type="button"
            onClick={() => setShowDialog(true)}
            className="btn-secondary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '9999px',
              fontSize: '12px',
              fontWeight: 600,
              border: '1px solid var(--border-glass)',
              background: 'var(--chip-bg)',
              color: 'var(--accent)',
              cursor: 'pointer',
            }}
          >
            <Plus size={14} />
            <span>Agregar salida</span>
          </button>
        )}
      </div>

      {voidError && (
        <div role="alert" style={{ padding: '8px 12px', borderRadius: '10px', background: 'var(--error-soft)', border: '1px solid var(--border-error)', color: 'var(--error)', fontSize: '12px' }}>
          {voidError}
        </div>
      )}

      {items.length === 0 ? (
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
          No registraste salidas de caja hoy.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {items.map((item) => (
            <div
              key={item.id}
              style={{
                padding: '10px 12px',
                borderRadius: '12px',
                background: 'var(--surface-soft)',
                border: '1px solid var(--border-glass)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    {item.hora && <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{item.hora}</span>}
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>{item.etiqueta}</span>
                    {item.a_quien && <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>({item.a_quien})</span>}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {item.nota && <span>{item.nota} · </span>}
                    {item.registrado_por && <span>Por: {item.registrado_por}</span>}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <strong style={{ fontSize: '13px', color: 'var(--text-main)' }}>{formatUsd(item.monto)}</strong>
                  {!isClosed && item.es_mio && (
                    <button
                      type="button"
                      onClick={() => handleOpenVoid(item.id)}
                      style={{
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
                      }}
                    >
                      <Ban size={12} />
                      <span>Anular</span>
                    </button>
                  )}
                </div>
              </div>

              {confirmVoidId === item.id && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid var(--border-glass)', paddingTop: '8px' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="form-input"
                      value={voidMotivo}
                      onChange={(e) => setVoidMotivo(e.target.value)}
                      placeholder="Motivo de anulación"
                      aria-label="Motivo de anulación"
                      maxLength={MAX_MOTIVO}
                      style={{ flex: '1 1 160px', fontSize: '12px', padding: '6px 8px' }}
                    />
                    <button
                      type="button"
                      disabled={voiding}
                      onClick={() => handleConfirmVoid(item.id)}
                      style={{ padding: '6px 12px', borderRadius: '9999px', border: 'none', background: 'var(--error)', color: 'var(--ualdo-blanco)', fontSize: '11px', fontWeight: 600, cursor: voiding ? 'not-allowed' : 'pointer' }}
                    >
                      {voiding ? 'Anulando...' : 'Confirmar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmVoidId(null)}
                      style={{ padding: '6px 12px', borderRadius: '9999px', border: '1px solid var(--border-glass)', background: 'var(--chip-bg)', color: 'var(--text-main)', fontSize: '11px', fontWeight: 600, cursor: 'pointer' }}
                    >
                      Cancelar
                    </button>
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    El motivo es obligatorio: escribe entre {MIN_MOTIVO} y {MAX_MOTIVO} caracteres.
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showDialog && (
        <CashOutflowDialog
          fecha={fecha}
          onClose={() => setShowDialog(false)}
          onSaved={onChanged}
        />
      )}
    </div>
  );
}
