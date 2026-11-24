import React from 'react';
import { CheckCircle2, X } from 'lucide-react';

/** Confirmación antes de marcar la hoja como pasada a RunFood (Brief 48p). */
export default function RunfoodMarkDialog({ busy = false, onCancel, onConfirm }) {
  return (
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
        aria-labelledby="runfood-mark-title"
        className="glass-card"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '18px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
          <h3 id="runfood-mark-title" style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>
            ¿Ya pasaste la hoja a RunFood?
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: '2px' }}
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Ualdo comprobará con las próximas lecturas de RunFood si los ajustes quedaron igual. Después de marcarla no podrás cambiarla.
        </p>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onCancel}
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
            onClick={onConfirm}
            disabled={busy}
            style={{
              padding: '8px 14px',
              borderRadius: '9999px',
              border: 'none',
              background: 'var(--primary)',
              color: 'var(--on-primary)',
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: busy ? 'not-allowed' : 'pointer',
              opacity: busy ? 0.6 : 1,
            }}
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{busy ? 'Marcando...' : 'Sí, ya la pasé'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
