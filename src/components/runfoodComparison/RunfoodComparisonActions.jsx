import React, { useState } from 'react';
import { CheckCheck, X } from 'lucide-react';

/** Botón y diálogo de confirmación para "Aceptar todas" (Brief 65p). */
export default function RunfoodComparisonActions({ lineas = [], busy = false, onAcceptAll }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const undecidedCount = lineas.filter((line) => line.decision === null).length;

  if (undecidedCount === 0) return null;

  const handleConfirm = () => {
    setConfirmOpen(false);
    onAcceptAll();
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={busy}
          className="btn-primary"
          style={{
            padding: '8px 14px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            opacity: busy ? 0.6 : 1,
            cursor: busy ? 'not-allowed' : 'pointer',
          }}
        >
          <CheckCheck size={14} aria-hidden="true" />
          <span>Aceptar todas</span>
        </button>
      </div>

      {confirmOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--overlay)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '18px',
            zIndex: 60,
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="runfood-accept-all-title"
            className="glass-card"
            style={{ width: '100%', maxWidth: '400px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 id="runfood-accept-all-title" style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>
                ¿Aceptar todas las diferencias?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                aria-label="Cerrar"
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Se aceptará lo contado en las {undecidedCount} diferencias pendientes y quedará listo para la hoja de ajustes.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '9999px',
                  border: '1px solid var(--border-glass)',
                  background: 'var(--chip-bg)',
                  color: 'var(--text-main)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={busy}
                className="btn-primary"
                style={{ padding: '8px 14px', borderRadius: '9999px', fontSize: '12px', fontWeight: 600 }}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
