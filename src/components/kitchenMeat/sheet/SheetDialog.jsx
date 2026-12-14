import React from 'react';
import { X } from 'lucide-react';
import { secondaryButton } from '../kitchenMeatStyles';

const BACKDROP = {
  position: 'fixed',
  inset: 0,
  zIndex: 50,
  background: 'var(--overlay)',
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'center',
  padding: '16px',
};

const PANEL = {
  width: '100%',
  maxWidth: '480px',
  maxHeight: '90vh',
  overflowY: 'auto',
  padding: '20px',
  borderRadius: '20px 20px 16px 16px',
  boxShadow: 'var(--shadow-dialog)',
  display: 'flex',
  flexDirection: 'column',
  gap: '14px',
};

/** Capa modal de los diálogos de la planilla, con botón de cerrar siempre accesible. */
export default function SheetDialog({ title, titleId, onClose, busy, children }) {
  return (
    <div style={BACKDROP}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="glass-card" style={PANEL}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
          <h3 id={titleId} style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--text-main)' }}>
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Cerrar"
            style={{ ...secondaryButton, width: 44, minWidth: 44, padding: 0 }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
