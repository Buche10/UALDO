import React from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { DIALOG_Z_INDEX, secondaryButton } from '../kitchenMeatStyles';

const BACKDROP = {
  position: 'fixed',
  inset: 0,
  zIndex: DIALOG_Z_INDEX,
  background: 'var(--overlay)',
  display: 'flex',
  alignItems: 'flex-end',
  justifyContent: 'center',
  padding: '16px',
};

const PANEL = {
  width: '100%',
  maxWidth: '480px',
  maxHeight: 'calc(100dvh - 32px)',
  overflowY: 'auto',
  padding: '20px 20px 0',
  borderRadius: '20px 20px 16px 16px',
  boxShadow: 'var(--shadow-dialog)',
  display: 'flex',
  flexDirection: 'column',
  gap: '14px',
};

const FOOTER = {
  position: 'sticky',
  bottom: 0,
  margin: '0 -20px',
  padding: '12px 20px calc(var(--safe-bottom, 0px) + 20px)',
  background: 'var(--bg-card)',
  borderTop: '1px solid var(--border-glass)',
  display: 'flex',
  flexDirection: 'column',
};

/**
 * Capa modal de los diálogos de la planilla, con botón de cerrar siempre accesible.
 * Se monta en `document.body` por encima de la barra inferior, y `footer` (el botón
 * principal) queda fijo al final del panel aunque el teclado esté abierto.
 */
export default function SheetDialog({ title, titleId, onClose, busy, footer, children }) {
  return createPortal(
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
        {footer ? <div style={FOOTER}>{footer}</div> : <div aria-hidden="true" style={{ minHeight: '20px' }} />}
      </div>
    </div>,
    document.body,
  );
}
