import React from 'react';
import { AlertTriangle, AlertCircle, CheckCircle2 } from 'lucide-react';

const TONOS = {
  success: { bg: 'var(--success-soft)', border: 'var(--border-success)', color: 'var(--success)', Icon: CheckCircle2 },
  warning: { bg: 'var(--warning-soft)', border: 'var(--border-warning)', color: 'var(--warning)', Icon: AlertTriangle },
  error: { bg: 'var(--error-soft)', border: 'var(--border-error)', color: 'var(--error)', Icon: AlertCircle },
};

/**
 * Aviso del formulario de cierre (Brief 72p_fix): el mismo recuadro pastilla
 * para el recuento, el error de validación y el aviso del motor.
 */
export default function DeclarationNotice({ tone = 'error', role = 'alert', children }) {
  const { bg, border, color, Icon } = TONOS[tone] || TONOS.error;

  return (
    <div
      role={role}
      style={{
        padding: '11px 14px',
        borderRadius: '12px',
        background: bg,
        border: `1px solid ${border}`,
        color,
        fontSize: '13px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
      }}
    >
      <Icon size={16} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
